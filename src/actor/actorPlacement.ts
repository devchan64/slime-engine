import type {SurfacePosition as Position} from '@slime/engine/surface';
import type {Surface} from '../camera/elevation.js';

/** 논리 셀은 유지하고, 지도 안의 연속된 표시 셀 중앙에 발밑을 맞춘다. */
export function calculateActorPlacement(actorLogicalPosition: Position, actorDisplayTiles: number,
  currentMapSurface: Surface, projectTerrainCell: (cellPosition: Position) => {x:number;y:number},
  calculateTerrainDepth: (cellPosition: Position) => number) {
  if (actorDisplayTiles !== 1 && actorDisplayTiles !== 2) throw new Error('지원하지 않는 표시 영역입니다.');
  if (currentMapSurface.columns < actorDisplayTiles || currentMapSurface.rows < actorDisplayTiles)
    throw new Error('개체 표시 영역보다 지도가 작습니다.');
  const firstDisplayColumn = Math.min(actorLogicalPosition.column, currentMapSurface.columns - actorDisplayTiles);
  const firstDisplayRow = Math.min(actorLogicalPosition.row, currentMapSurface.rows - actorDisplayTiles);
  const actorDisplayCells = Array.from({length:actorDisplayTiles * actorDisplayTiles}, (_, displayCellIndex) => ({
    column:firstDisplayColumn + displayCellIndex % actorDisplayTiles,
    row:firstDisplayRow + Math.floor(displayCellIndex / actorDisplayTiles),
  }));
  const projectedDisplayCells = actorDisplayCells.map(projectTerrainCell);
  return {x:projectedDisplayCells.reduce((totalProjectedValue,currentProjectedCell) => totalProjectedValue + currentProjectedCell.x,0) / projectedDisplayCells.length,
    y:projectedDisplayCells.reduce((totalProjectedValue,currentProjectedCell) => totalProjectedValue + currentProjectedCell.y,0) / projectedDisplayCells.length,
    depth:Math.max(...actorDisplayCells.map(calculateTerrainDepth)), cells:actorDisplayCells};
}

type NameplateBounds = {left:number; right:number; top:number; bottom:number};
type HeadLabel = {x:number; y:number; width:number; height:number};

/** 머리 좌표와 명패 크기, 간격은 모두 같은 투영 단위다. 겹침은 허용하고 화면 경계에서만 보정한다. */
export function placeActorNameplate(label:HeadLabel, view:NameplateBounds, gap:number, bottomInset:number) {
  const {x,y,width,height} = label;
  const halfWidth = width / 2;
  const bottomLimit = view.bottom - bottomInset;
  if (![x,y,width,height,view.left,view.right,view.top,view.bottom,gap,bottomInset].every(Number.isFinite) ||
      width <= 0 || height <= 0 || gap < 0 || bottomInset < 0 ||
      x < view.left || x > view.right || y < view.top || y > view.bottom ||
      width > view.right - view.left || height + 2 * gap > bottomLimit - view.top) return null;
  const bottom = Math.max(view.top + height + gap, Math.min(y - gap, bottomLimit - gap));
  return {x:Math.max(view.left + halfWidth, Math.min(x, view.right - halfWidth)), halfWidth, top:bottom-height, bottom};
}
