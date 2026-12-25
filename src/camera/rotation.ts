import type {SurfacePosition as Position} from '@slime/engine/surface';
import type { Surface } from './elevation.js';

export type MapRotation = 0 | 1 | 2 | 3;
export const nextRotation = (rotation: MapRotation, direction: -1 | 1): MapRotation =>
  ((rotation + direction + 4) % 4) as MapRotation;

// 논리 좌표는 유지하고 렌더링 좌표만 90도 단위로 바꾼다.
export function toView(p: Position, map: Surface, rotation: MapRotation): Position {
  switch (rotation) {
    case 0: return { ...p };
    case 1: return { column: map.rows - 1 - p.row, row: p.column };
    case 2: return { column: map.columns - 1 - p.column, row: map.rows - 1 - p.row };
    case 3: return { column: p.row, row: map.columns - 1 - p.column };
  }
}
export function fromView(p: Position, map: Surface, rotation: MapRotation): Position {
  const dimensions = rotation % 2 ? { columns: map.rows, rows: map.columns } : map;
  return toView(p, dimensions, ((4 - rotation) % 4) as MapRotation);
}
export function rotatedSurface(map: Surface, rotation: MapRotation): Surface {
  const columns = rotation % 2 ? map.rows : map.columns;
  const rows = rotation % 2 ? map.columns : map.rows;
  // 회전마다 전체 고도 행렬을 복사하지 않고 필요한 셀을 원본 좌표로 조회한다.
  const heightSource = map.elevations || map.heightSource
    ? {surface: map, position: (p: Position) => fromView(p, map, rotation)} : undefined;
  // 현행 화면은 계단을 합성하지 않는다. 구버전 통행 판정용 연결만 회전한다.
  return { bridgeTextureKeys:map.bridgeTextureKeys, ambientTint:map.ambientTint, bridges:map.bridges?.map(currentBridgeRecord=>({...currentBridgeRecord,start:toView(currentBridgeRecord.start,map,rotation),end:toView(currentBridgeRecord.end,map,rotation)})), terrainMovementVersion:map.terrainMovementVersion, columns, rows, safeTown: map.safeTown, renderKind:map.renderKind, heightSource, elevationTiles: [], ramps: map.ramps?.map(ramp => ({ ...ramp,
    start: toView(ramp.start, map, rotation), end: toView(ramp.end, map, rotation),
  })) };
}
export function rotateConnections(mask: number, rotation: MapRotation): number {
  return ((mask << rotation) | (mask >> (4 - rotation))) & 15;
}
