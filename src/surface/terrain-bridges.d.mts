/** 교량이 지나가는 맵의 열·행 위치. */
export type BridgePosition = {column:number;row:number};
/** 두 끝점과 상판 고도 및 재질을 명시한 직선 교량. */
export type TerrainBridge = {id:string;start:BridgePosition;end:BridgePosition;elevation:number;material:'timber'|'stone'|'farm-timber'};
/** 축에 평행한 교량을 시작점에서 끝점까지 양 끝을 포함해 셀 순서로 나열한다. */
export function enumerateBridgeCells(currentBridgeRecord:TerrainBridge):BridgePosition[];
/** 양 끝을 제외한 상판 내부 셀을 포함하는 교량을 찾는다. 없으면 undefined다. */
export function findBridgeSurface(currentCellPosition:BridgePosition,currentMapSurface:{bridges?:TerrainBridge[]}):TerrainBridge|undefined;
/** 이웃 셀 간 이동이 교량의 옆면을 가로지르지 않는지 판정한다. */
export function canTraverseBridgeEdge(currentStartPosition:BridgePosition,currentEndPosition:BridgePosition,currentMapSurface:{bridges?:TerrainBridge[]}):boolean;
/** 교량 위치와 고도 및 지형 연결 조건을 검사한다. 잘못된 교량은 예외를 낸다. */
export function validateBridgeSurfaces(currentMapSurface:{columns:number;rows:number;elevations:number[][];bridges?:TerrainBridge[]}):void;
/** 상판을 지날 수 있게 차단 목록을 보정한다. 교량이 없으면 입력을 그대로 돌려준다. */
export function prepareBridgeTraversalSurface<T extends {columns:number;rows:number;elevations:number[][];blocked:BridgePosition[];bridges?:TerrainBridge[]}>(currentMapSurface:T):T;
