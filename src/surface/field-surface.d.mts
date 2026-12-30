import type {TerrainBridge} from './terrain-bridges.mjs';
/** 맵의 논리 위치를 나타내는 열·행 쌍. */
export type SurfacePosition = {column:number;row:number};
/** 투영된 화면의 가로·세로 픽셀 좌표. */
export type SurfacePoint = {x:number;y:number};
/** 계단 셀과 낮은 쪽 이웃의 논리 위치. */
export type SurfaceStair = {cell:SurfacePosition;lower:SurfacePosition};
/** 셀 수와 고도, 계단·교량 및 회전 원본을 포함하는 지형 입력. */
export type SurfaceRecord = {terrainRelief?:Readonly<{
  smoothSteps:boolean; stepRiseRatio?:number; cliffShadow:number; levelMaterials:readonly string[];
  cornerRadius?:number; defaultEdge?:Readonly<{cover:number;shade:number}>;
  edgeMaterials?:Readonly<Record<string,Readonly<{cover:number;shade:number}>>>;
}>;smoothPavedRoads?:boolean;bridgeTextureKeys?:Readonly<Record<'connection'|'farm-timber'|'stone'|'timber',string>>;id?:string;terrainRows?:string[];terrainCodes?:Record<string,string>;ambientTint?:string;bridges?:TerrainBridge[];columns:number;rows:number;elevations?:number[][];heightSource?:{surface:SurfaceRecord;
  /** 현재 셀을 고도 원본의 셀로 역변환한다. */
  position:(currentCellPosition:SurfacePosition)=>SurfacePosition};elevationTiles?:SurfaceStair[];elevationTileIndex?:ReadonlyMap<string,SurfaceStair>};
/** 마름모 폭·높이와 단차(px), 투영 원점 및 회전 설정. */
export type RenderOptions = {depthOrigin?:SurfacePosition;billboardScale?:number;tileWidth:number;tileHeight:number;elevationHeight:number;baseThickness:number;originX?:number;originY?:number;rotation?:number};
/** 지형 투영 모듈이 따르는 공통 엔진 버전. */
export const FIELD_SURFACE_VERSION:string;
/** 필드 투영에 사용하는 기본 타일 크기와 고도 간격(px). */
export const FIELD_RENDER_METRICS:Readonly<RenderOptions>;
/** 교량 상판이 있는 셀은 상판 고도를, 나머지는 지면 고도를 반환한다. */
export function readSurfaceHeight(currentCellPosition:SurfacePosition,currentMapSurface:SurfaceRecord):number;
/** 원점을 중심으로 논리 열·행을 90도 단위로 회전한다. */
export function rotateSurfacePosition(currentCellPosition:SurfacePosition,currentQuarterTurns?:number):SurfacePosition;
/**
 * 논리 꼭짓점을 마름모 격자에 투영한다.
 * @param currentVertexPosition - 열·행과 위로 올릴 높이(px). 고도 단계에 단차를 곱한 값을 사용한다.
 * @param currentRenderOptions - 타일의 전체 대각선 길이(px), 90도 단위 회전과 원점.
 * @returns 원점에 상대 변위를 더한 픽셀 좌표. y는 아래로 증가한다.
 */
export function projectSurfaceVertex(currentVertexPosition:SurfacePosition & {height?:number},currentRenderOptions:RenderOptions):SurfacePoint;
/** 해당 셀의 계단 레코드를 찾는다. 일치하는 계단이 없으면 undefined다. */
export function findSurfaceStair<T extends SurfaceStair = SurfaceStair>(currentCellPosition:SurfacePosition,currentMapSurface:SurfaceRecord & {elevationTiles?:T[]}):T|undefined;
/** 교량과 지형의 고도를 반영해 셀 중심을 화면 픽셀로 투영한다. */
export function projectSurfaceCell(currentCellPosition:SurfacePosition,currentMapSurface:SurfaceRecord,currentRenderOptions:RenderOptions):SurfacePoint;
/** 셀의 노출된 단차를 절벽 다각형으로 투영한다. 고도 정보가 없으면 빈 배열이다. */
export function buildSurfaceCliffs(currentCellPosition:SurfacePosition,currentMapSurface:SurfaceRecord,currentRenderOptions:RenderOptions):Array<SurfacePoint[] & {rampWall?:boolean}>;
/** 계단 셀과 낮은 쪽 셀을 잇는 단별 윗면·옆면을 투영해 표시 순서로 구성한다. */
export function buildSurfaceStairs(currentStairRecord:SurfaceStair,currentMapSurface:SurfaceRecord,currentRenderOptions:RenderOptions):{points:SurfacePoint[];top:boolean}[];
/** 화면 점이 같은 픽셀 좌표계에 있는 다각형 내부인지 판정한다. */
export function containsSurfacePoint(currentScreenPoint:SurfacePoint,currentPolygonPoints:SurfacePoint[]):boolean;

/** 타일 폭과 고도 간격으로 절벽 이미지의 가로·세로 배율을 계산한다. 원본 치수는 유한한 양수여야 한다. */
export function resolveCliffTextureScale(currentRenderOptions:RenderOptions,currentTextureWidth:number,currentTextureHeight:number):{scaleX:number;scaleY:number};


/** 교량 상판을 제외한 지면 고도를 읽는다. 경계 밖이거나 높이가 없으면 0이다. */
export function readGroundSurfaceHeight(currentCellPosition:SurfacePosition,currentMapSurface:SurfaceRecord):number;

/** 도로 평탄화를 켠 포장 셀은 꼭짓점 주변 높이를 평균하고 그 외에는 기본 고도를 사용한다. */
export function readRoadSurfaceVertexHeight(currentCellPosition:SurfacePosition,currentColumnOffset:number,currentRowOffset:number,currentMapSurface:SurfaceRecord):number;

type TerrainEdgeProfile = Readonly<{cover:number;shade:number}>;
export const TERRAIN_EDGE_PROFILES: Readonly<Record<'grass'|'earth'|'stone',TerrainEdgeProfile>>;
export const DEFAULT_TERRAIN_RELIEF: Readonly<{
  smoothSteps:boolean; stepRiseRatio:number; cornerRadius:number;
  defaultEdge:TerrainEdgeProfile; cliffShadow:number;
}>;
