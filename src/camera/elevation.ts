import {MAP_ORIGIN,TERRAIN_DEPTH} from '@slime/engine/core';
export {MAP_ORIGIN,TERRAIN_DEPTH} from '@slime/engine/core';
import {projectSurfaceCell, buildSurfaceCliffs, buildSurfaceStairs} from "@slime/engine/surface";
import {MAP_TILE_WIDTH, MAP_TILE_HEIGHT, MAP_ELEVATION_HEIGHT, MAP_BASE_THICKNESS, resolveMapTileSize} from "./renderMetrics.js";
import {findSurfaceStair,readSurfaceHeight} from '@slime/engine/surface';
import {type TerrainBridge} from '@slime/engine/surface/terrain-bridges';
import type {SurfacePosition as Position} from '@slime/engine/surface';

/** 지형의 두 셀을 연결하는 시작점과 끝점 및 선택적 식별자. */
export type TerrainLink = { start: Position; end: Position; id?: string;
  kind?: 'stairs' | 'ladder'; asset?: 'stone-stairs' | 'timber-ladder' };
/** 계단이 차지하는 셀과 낮은 쪽 이웃을 지정하는 지형 타일. */
export type ElevationTile = {id:string;kind:'stairs';asset:'stone-step-tile';cell:Position;lower:Position};
/** 카메라 투영에 필요한 맵 크기와 고도, 회전 전 원본 참조. */
export type Surface = Pick<import('@slime/engine/surface').SurfaceRecord,'bridgeTextureKeys'|'smoothPavedRoads'|'terrainRelief'|'terrainRows'|'terrainCodes'> & { ambientTint?:string; terrainEffects?:import('@slime/engine/field').TerrainEffectRecord[]; objects?:import('@slime/engine/field').FieldSceneryRecord[]; renderKind?:'field'|'town'|'battle'; bridges?:TerrainBridge[]; terrainMovementVersion?:1|2; columns: number; rows: number; safeTown?: boolean; elevations?: number[][];
  heightSource?: { surface: Surface;
  /** 현재 셀을 고도 원본의 셀로 역변환한다. */
  position: (p: Position) => Position };
  ramps?: TerrainLink[]; elevationTiles?: ElevationTile[];
  elevationTileIndex?: ReadonlyMap<string, ElevationTile> };
/** 고도 한 단계가 화면 위로 이동하는 픽셀 수. */
export const ELEVATION_STEP = MAP_ELEVATION_HEIGHT;
/** 기본 타일의 투영 폭과 높이(px). */
export const CELL_WIDTH = MAP_TILE_WIDTH, CELL_HEIGHT = MAP_TILE_HEIGHT;
/** 높이 0인 지면 아래에 표시하는 판 두께(px). */
export const BASE_THICKNESS = MAP_BASE_THICKNESS;
/** 열과 행이 모두 정수이며 맵 경계 안에 있는지 검사한다. */
export const inBounds = (p: Position, map: Surface) => Number.isInteger(p.column) && Number.isInteger(p.row) && p.column >= 0 && p.row >= 0 && p.column < map.columns && p.row < map.rows;
/** 회전 원본까지 따라가 셀 고도를 읽는다. 범위 밖이면 0이다. */
export const heightAt = (p: Position, map: Surface): number => {
  if (!inBounds(p,map)) return 0;
  if (map.heightSource) return heightAt(map.heightSource.position(p), map.heightSource.surface);
  return readSurfaceHeight(p,map);
};
/** 열과 행의 합으로 지형 그리기 순서에 사용할 깊이를 계산한다. */
export const cellDepth = (p: Position) => TERRAIN_DEPTH.base + (p.column + p.row) * TERRAIN_DEPTH.stride;
/** 안내 표시는 가장 앞쪽 셀의 지형·개체보다 위에 둔다. */
export const mapAnnotationDepth = (map: Surface) => Math.max(TERRAIN_DEPTH.annotation,
  cellDepth({column:map.columns-1,row:map.rows-1}) + TERRAIN_DEPTH.stride);
/** 폐기된 계단 색인과 목록은 Surface 정책에 따라 무시한다. */
export const elevationTileAt = (p: Position, map: Surface): ElevationTile | undefined =>
  findSurfaceStair<ElevationTile>(p,map);
function resolveSurfaceRenderOptions(currentMapSurface:Surface){
  const currentTileDimensions=resolveMapTileSize(currentMapSurface);
  return {tileWidth:currentTileDimensions.width,tileHeight:currentTileDimensions.height,elevationHeight:ELEVATION_STEP,baseThickness:BASE_THICKNESS,originX:MAP_ORIGIN.x,originY:MAP_ORIGIN.y};
}
/** 맵별 타일 크기와 고도를 반영해 셀 중심을 월드 픽셀 좌표로 변환한다. */
export const project = (currentCellPosition:Position,currentMapSurface:Surface) => {
  const currentProjectedPoint=projectSurfaceCell(currentCellPosition,currentMapSurface,resolveSurfaceRenderOptions(currentMapSurface));
  // 도시 건물 모서리는 소수 좌표이므로 소속 타일의 고도를 적용한다.
  if(currentMapSurface.safeTown&&(!Number.isInteger(currentCellPosition.column)||!Number.isInteger(currentCellPosition.row))){
    const currentGroundPosition={column:Math.floor(currentCellPosition.column),row:Math.floor(currentCellPosition.row)};
    currentProjectedPoint.y-=heightAt(currentGroundPosition,currentMapSurface)*ELEVATION_STEP;
  }
  return currentProjectedPoint;
};
/** 계단 면의 투영 꼭짓점과 선택 가능한 윗면 여부. */
export type TileFace = { points:{x:number;y:number}[]; top:boolean };
/** 계단과 낮은 이웃의 높이 차를 투영한 윗면과 옆면 목록을 만든다. */
export function elevationTileFaces(currentStairRecord:ElevationTile,currentMapSurface:Surface):TileFace[]{
  return buildSurfaceStairs(currentStairRecord,currentMapSurface,resolveSurfaceRenderOptions(currentMapSurface));
}
/** 지정 셀에서 드러나는 절벽의 투영 다각형을 구한다. */
export function cliffFaces(currentCellPosition:Position,currentMapSurface:Surface){
  return buildSurfaceCliffs(currentCellPosition,currentMapSurface,resolveSurfaceRenderOptions(currentMapSurface));
}
const contains = (x:number,y:number,polygon:{x:number;y:number}[]) => {
  let inside=false;
  for(let i=0,j=polygon.length-1;i<polygon.length;j=i++){
    const a=polygon[i],b=polygon[j];
    if((a.y>y)!==(b.y>y) && x<(b.x-a.x)*(y-a.y)/(b.y-a.y)+a.x)inside=!inside;
  }
  return inside;
};
// 앞쪽 지면/절벽부터 검사하므로 가려진 뒤쪽 타일을 선택하지 않는다.

/** 고도 범위 안에서 월드 픽셀을 덮는 셀을 찾는다. 옆면·빈 곳·비유한 좌표는 null이다. */
export function pickSurface(x:number,y:number,map:Surface,heights:{min:number;max:number}):Position|null {
  const currentPickingPadding = resolveMapTileSize(map).height + BASE_THICKNESS + ELEVATION_STEP;
  if(!Number.isFinite(x)||!Number.isFinite(y))return null;
  // 지면·계단·절벽은 셀 중심에서 가로 반 셀 범위를 넘지 않는다.
  // column-row 후보를 먼저 좁혀 전체 면적 대신 대각선 수에 비례해 검사한다.
  const difference=(x-MAP_ORIGIN.x)/(resolveMapTileSize(map).width/2);
  const first=Math.max(1-map.rows,Math.floor(difference)-1);
  const last=Math.min(map.columns-1,Math.ceil(difference)+1);
  if(first>last)return null;
  // 준비된 고도 범위를 쓰면 멀리 있는 대각선도 검사하지 않는다.
  // 수직 여유는 계단 측면·절벽 바닥까지 포함하며 앞→뒤 순서는 유지한다.
  const firstDiagonal=Math.max(0,Math.ceil((y-MAP_ORIGIN.y-currentPickingPadding+heights.min*ELEVATION_STEP)/(resolveMapTileSize(map).height/2)));
  const lastDiagonal=Math.min(map.columns+map.rows-2,Math.floor((y-MAP_ORIGIN.y+currentPickingPadding+heights.max*ELEVATION_STEP)/(resolveMapTileSize(map).height/2)));
  for(let diagonal=lastDiagonal;diagonal>=firstDiagonal;diagonal--)
    for(let delta=first;delta<=last;delta++){
      const row=(diagonal-delta)/2,column=diagonal-row;
      if(!Number.isInteger(row)||row<0||row>=map.rows||column<0||column>=map.columns)continue;
      const cell={column,row},p=project(cell,map);
      const tile=elevationTileAt(cell,map);
      if(tile){
        for(const face of elevationTileFaces(tile,map).reverse())
          if(contains(x,y,face.points))return face.top?cell:null;
        continue;
      }
      if(Math.abs(x-p.x)/(resolveMapTileSize(map).width/2)+Math.abs(y-p.y)/(resolveMapTileSize(map).height/2)<=1)return cell;
      if(cliffFaces(cell,map).some(face=>contains(x,y,face)))return null;
    }
  return null;
}

/** 높이가 없는 도시 바닥은 모든 건물·캐릭터보다 먼저 그린다. */
export function resolveCityGroundDepth(currentCellDepth:number,currentMapSurface:Surface):number {
  if(!currentMapSurface.safeTown || currentMapSurface.elevations?.some(currentElevationRow=>currentElevationRow.some(currentElevationValue=>currentElevationValue!==0)))return currentCellDepth;
  return currentCellDepth-(currentMapSurface.columns+currentMapSurface.rows)*TERRAIN_DEPTH.stride-TERRAIN_DEPTH.base;
}
