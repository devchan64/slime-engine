import type {TerrainBridge} from './terrain-bridges.mjs';
/** 열·행에 보행면 식별자를 더한 위치. 식별자를 생략하면 지면이다. */
export type LayeredPosition = {column:number;row:number;surfaceId?:string};
/** 고도 격자와 면별 차단 위치 및 교량을 포함하는 통행 그래프 입력. */
export type LayeredSurface = {columns:number;rows:number;elevations:number[][];blocked:LayeredPosition[];bridges?:TerrainBridge[]};
/** 보행면 목록·고도·인접 셀·한 걸음 이동 및 경로 탐색을 제공하는 그래프. */
export type LayeredTraversal = {
 /** 통행 그래프에 등록된 모든 보행면 위치를 나열한다. */
 listSurfacePositions():Readonly<LayeredPosition>[];
 /** 보행면의 고도를 단계 단위로 읽는다. 없는 면은 예외를 낸다. */
 readSurfaceElevation(currentCellPosition:LayeredPosition):number;
 /** 한 번에 이동할 수 있는 이웃을 반환한다. 출발 면이 없으면 실패한다. */
 listSurfaceNeighbors(currentCellPosition:LayeredPosition):Readonly<LayeredPosition>[];
 /** 두 면이 직접 연결됐는지 검사한다. 존재하지 않는 면은 거부한다. */
 canTraverseStep(currentStartPosition:LayeredPosition,currentEndPosition:LayeredPosition):boolean;
 /** 최소 이동 횟수 경로를 반환한다. 단절된 면 사이는 null이며 미등록 면은 예외를 낸다. */
 findSurfaceRoute(currentStartPosition:LayeredPosition,currentEndPosition:LayeredPosition):Readonly<LayeredPosition>[]|null;
};
/** 같은 셀에 있는 지면과 교량을 구별할 수 있도록 위치를 문자열 키로 변환한다. */
export function layeredPositionKey(currentCellPosition:LayeredPosition):string;
/** 지면과 교량을 분리한 통행 그래프를 만든다. 잘못된 차단 위치나 교량 연결은 예외를 내며 경로가 없으면 경로 조회는 null을 반환한다. */
export function buildLayeredTraversal(currentMapSurface:LayeredSurface):LayeredTraversal;
