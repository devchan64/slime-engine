import type Phaser from 'phaser';
import type {SurfacePosition as Position} from '@slime/engine/surface';
import { projectSurfaceVertex } from '@slime/engine/surface';
import { MAP_ORIGIN, type Surface } from '../../camera/elevation.js';
import { resolveMapRenderOptions } from '@slime/engine/core';

// 화면 좌표에서 위 꼭짓점부터 시계 방향으로 이동 범위의 변을 구분한다.
/** 화면 위 꼭짓점에서 시계 방향으로 센 변(0~3)이 판 바깥과 맞닿는지 판정한다. */
export function isBoardEdge(view: Position, surface: Surface, edge: number) {
  switch (edge) {
    case 0: return view.row === 0;
    case 1: return view.column === surface.columns - 1;
    case 2: return view.row === surface.rows - 1;
    case 3: return view.column === 0;
    default: return false;
  }
}

const CONTACT_LAYERS = 8;
const CONTACT_ALPHA_STEP = 0.014;
const CONTACT_COLOR = 0x171d14;

// 회전한 판의 밑면을 기준으로 한다. 높은 타일의 윗면에는 그림자를 투영하지 않는다.
/** 회전된 판의 밑면에 맞춰 그래픽에 접지 그림자를 그린다. */
export function drawBoardContact(shadow: Phaser.GameObjects.Graphics, surface: Surface) {
  const options = {...resolveMapRenderOptions(surface), originX: MAP_ORIGIN.x, originY: MAP_ORIGIN.y};
  const right = surface.columns - 0.5, bottom = surface.rows - 0.5;
  const base = [
    {column: -0.5, row: -0.5}, {column: right, row: -0.5},
    {column: right, row: bottom}, {column: -0.5, row: bottom},
  ].map(vertex => projectSurfaceVertex(vertex, options));
  function outline(layer:number) {
    const spread = options.tileHeight * layer / 20;
    return base.map(({x, y}, index) => ({
      x: x + (index === 1 ? 2 * spread : index === 3 ? -2 * spread : 0),
      y: y + options.baseThickness / 2 + (index === 0 ? -spread : index === 2 ? spread : 0),
    }));
  }

  // 같은 색을 여러 번 덧칠한 누적 알파를 미리 구해 각 띠와 중심부를 한 번씩만 그린다.
  let outer = outline(CONTACT_LAYERS);
  let opacity = 0;
  for (let layer = CONTACT_LAYERS; layer >= 1; layer--) {
    const alpha = (CONTACT_LAYERS + 1 - layer) * CONTACT_ALPHA_STEP;
    opacity += (1 - opacity) * alpha;
    shadow.fillStyle(CONTACT_COLOR, opacity);
    if (layer === 1) {
      shadow.fillPoints(outer, true);
      break;
    }
    const inner = outline(layer - 1);
    for (let edge = 0; edge < outer.length; edge++) {
      const next = (edge + 1) % outer.length;
      shadow.fillPoints([outer[edge], outer[next], inner[next], inner[edge]], true);
    }
    outer = inner;
  }
}
