import type {SurfacePosition as Position} from '@slime/engine/surface';
import { heightAt, type Surface } from '../camera/elevation.js';
import { fromView, toView, type MapRotation } from '../camera/rotation.js';

// 마름모의 위 꼭짓점부터 시계 방향으로 각 변 건너편의 화면 좌표를 찾는다.
const neighbors = [[0, -1], [1, 0], [0, 1], [-1, 0]] as const;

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
