import {resolveMapTileSize} from "./renderMetrics.js";
import { BASE_THICKNESS, ELEVATION_STEP, MAP_ORIGIN, type Surface } from './elevation.js';

/** 카메라가 보는 월드 픽셀 사각형의 네 경계. */
export type ViewBounds = {left:number;top:number;right:number;bottom:number};
/** 표시할 타일의 첫 열·행과 마지막 열·행. */
export type TileWindow = {firstColumn:number;lastColumn:number;firstRow:number;lastRow:number;
  /** 평지 마을에서 투영 화면을 포함하는 열·행의 합과 차 범위. */
  diagonals?: {minSum:number; maxSum:number; minDifference:number; maxDifference:number};
};
// 장식과 선 두께, 카메라 이동 직전의 경계를 포함한다.


/** 회전 전 지형에서 가시 범위 계산에 필요한 최소·최대 고도를 읽는다. */
export function elevationRange(surface: Surface): {min:number;max:number} {
  if (surface.heightSource) return elevationRange(surface.heightSource.surface);
  let min=0,max=0;
  for(const row of surface.elevations ?? [])for(const height of row){min=Math.min(min,height);max=Math.max(max,height);}
  return {min,max};
}

/** 회전된 표시 좌표에서 지면·절벽·승강 타일 전체를 포함하는 보수적 범위. */
export function terrainWindow(surface: Surface, heights: {min:number;max:number}, bounds: ViewBounds): TileWindow {
  const currentTileDimensions = resolveMapTileSize(surface);
  const currentOverscanDistance = currentTileDimensions.width * 2;
  const differenceMin=(bounds.left-currentOverscanDistance-MAP_ORIGIN.x)/(currentTileDimensions.width/2);
  const differenceMax=(bounds.right+currentOverscanDistance-MAP_ORIGIN.x)/(currentTileDimensions.width/2);
  const sumMin=(bounds.top-currentOverscanDistance-BASE_THICKNESS-MAP_ORIGIN.y+heights.min*ELEVATION_STEP)/(currentTileDimensions.height/2);
  const sumMax=(bounds.bottom+currentOverscanDistance-MAP_ORIGIN.y+heights.max*ELEVATION_STEP)/(currentTileDimensions.height/2);
  const tiles: TileWindow = {
    firstColumn:Math.max(0,Math.floor((sumMin+differenceMin)/2)),
    lastColumn:Math.min(surface.columns-1,Math.ceil((sumMax+differenceMax)/2)),
    firstRow:Math.max(0,Math.floor((sumMin-differenceMax)/2)),
    lastRow:Math.min(surface.rows-1,Math.ceil((sumMax-differenceMin)/2)),
  };
  // 평지 마을만 사각 창 모서리의 화면 밖 타일을 제외한다. 높이·교량이 있으면 기존 보수적 범위를 쓴다.
  if (surface.safeTown && heights.min === 0 && heights.max === 0 && !surface.bridges?.length && !surface.elevationTiles?.length) {
    tiles.diagonals = {
      minSum:Math.floor(sumMin), maxSum:Math.ceil(sumMax),
      minDifference:Math.floor(differenceMin), maxDifference:Math.ceil(differenceMax),
    };
  }
  return tiles;
}

/** 화면 밖 자원은 폐기하고 겹치는 타일은 같은 객체를 유지한다. */
export class TerrainWindowCache<T> {
  private entries=new Map<string,T>();
  private previous='';
  private shared: T | undefined;
  /** 셀별 표시 자원을 만들고 폐기할 함수를 등록한다. */
  constructor(private create:(column:number,row:number)=>T,private dispose:(value:T)=>void,
    private createShared?:()=>T) {}
  /** 타일 창의 변화에 따라 새로 들어온 셀을 만들고 벗어난 셀을 해제한다. */
  sync(currentTileWindow:TileWindow) {
    const currentWindowSignature=JSON.stringify(currentTileWindow);
    if(currentWindowSignature===this.previous)return;
    if (this.shared === undefined && this.createShared) this.shared = this.createShared();
    const wanted = new Set<string>();
    const missing: {key:string;column:number;row:number}[] = [];
    const {firstColumn,lastColumn,firstRow,lastRow,diagonals} = currentTileWindow;
    for (let row=firstRow; row<=lastRow; row++) {
      const start = diagonals ? Math.max(firstColumn, diagonals.minSum-row, diagonals.minDifference+row) : firstColumn;
      const end = diagonals ? Math.min(lastColumn, diagonals.maxSum-row, diagonals.maxDifference+row) : lastColumn;
      for (let column=start; column<=end; column++) {
        const key = `${column},${row}`;
        wanted.add(key);
        if (!this.entries.has(key)) missing.push({key,column,row});
      }
    }
    // 일부 셀의 생성이 실패한 뒤 이전 창으로 돌아와도 빈 칸을 다시 채운다.
    this.previous = '';
    for (const [key,value] of this.entries) {
      if (wanted.has(key)) continue;
      this.dispose(value);
      this.entries.delete(key);
    }
    for (const {key,column,row} of missing) this.entries.set(key,this.create(column,row));
    this.previous=currentWindowSignature;
  }

  /** 캐시의 지형 자원을 폐기하고 표시 창 기록을 지운다. */
  clear(){
    for(const value of this.entries.values())this.dispose(value);
    this.entries.clear();
    if (this.shared !== undefined) this.dispose(this.shared);
    this.shared = undefined;
    this.previous='';
  }
}
