import type {SurfacePosition as Position} from '@slime/engine/surface';
import { heightAt, type Surface } from '../camera/elevation.js';
import { fromView, toView, type MapRotation } from '../camera/rotation.js';

// 마름모의 위 꼭짓점부터 시계 방향으로 각 변 건너편의 화면 좌표를 찾는다.
const neighbors = [[0, -1], [1, 0], [0, 1], [-1, 0]] as const;

/** 회전 후 이웃이 이동 불가이거나 고도가 다른 변을 반환한다. 위 꼭짓점부터 시계 방향으로 0~3을 사용한다. */
export function movementOutlineEdges(cell: Position, surface: Surface, rotation: MapRotation, reachable: ReadonlySet<string>) {
  const view = toView(cell, surface, rotation);
  const height = heightAt(cell, surface);
  const edges: number[] = [];
  neighbors.forEach(([dc, dr], edge) => {
    const neighbor = fromView({ column: view.column + dc, row: view.row + dr }, surface, rotation);
    if (!reachable.has(`${neighbor.column},${neighbor.row}`) || heightAt(neighbor, surface) !== height) edges.push(edge);
  });
  return edges;
}
