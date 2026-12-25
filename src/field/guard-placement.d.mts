/** 경비센터 점유 또는 관문 위치를 나타내는 셀 좌표. */
type GuardCellPosition={column:number;row:number};
/** 경비센터 후보를 선별할 맵 크기·지형 코드·차단 셀 및 고도. */
type GuardMapRecord={id?:string;columns:number;rows:number;terrainRows?:string[];terrainCodes?:Record<string,string>;blocked?:GuardCellPosition[];elevations?:number[][];elevationTiles?:{cell:GuardCellPosition}[]};
/** 정사각형 경비센터가 한 변에 점유하는 셀 수. */
export const GUARD_CENTER_FOOTPRINT_SIZE:number;
/** 관문 근처 도로에 인접한 평평한 2×2 후보를 고른다. 지형 정보나 후보가 없으면 예외를 낸다. */
export function resolveGuardDisplayPlacement(currentGatePosition:GuardCellPosition,currentMapRecord:GuardMapRecord):{position:GuardCellPosition;cells:GuardCellPosition[];width:number;height:number;distance:number};
/** 점유한 네 셀의 투영 위치를 평균해 경비센터의 화면 중심(px)을 반환한다. */
export function projectGuardDisplayCenter(currentPlacementRecord:{cells:GuardCellPosition[]},projectCurrentCell:(currentCell:GuardCellPosition)=>{x:number;y:number}):{x:number;y:number};
