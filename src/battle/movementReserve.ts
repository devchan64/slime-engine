import type {SurfacePosition as Position} from '@slime/engine/surface';

export const movementReservePalette = {
  both: 0x23db9a,
  attack: 0xffdc50,
  conditional: 0xc39aff,
  low: 0xff873a,
} as const;

export type MovementReserve = keyof typeof movementReservePalette;

type MovementCell = {
  position: Position;
  apReserve?: MovementReserve;
  maxReachableSteps?: number;
};

/** 도착 가능한 칸만 색인한다. 구형 또는 미지원 판정에는 기존 이동 표시를 유지한다. */
export function movementReserveColors(cells: readonly MovementCell[], key: (position: Position) => string) {
  const colors = new Map<string, number>();
  for (const cell of cells) {
    if (cell.maxReachableSteps !== undefined || !cell.apReserve) continue;
    if (Object.hasOwn(movementReservePalette, cell.apReserve))
      colors.set(key(cell.position), movementReservePalette[cell.apReserve]);
  }
  return colors;
}
