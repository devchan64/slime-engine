// Screen-space composition only. Keep the walking actor on the approved path.
export function composeCast(actors, mover, path, height) {
  const offsets = new Map();
  const occupied = [...path];
  const gap = height * .52;
  for (const {name,x,y} of actors) {
    if (name === mover && path.length) continue;
    const neighbors = occupied.filter(p => Math.abs(y-p.y) < height*1.08);
    const candidates = [x,...neighbors.flatMap(p=>[p.x-gap,p.x+gap])];
    const left = candidates.filter(cx=>neighbors.every(p=>Math.abs(cx-p.x)>=gap-.001))
      .sort((a,b)=>Math.abs(a-x)-Math.abs(b-x))[0];
    offsets.set(name,left-x);
    occupied.push({x:left,y});
  }
  return {offsets,occupied};
}

// 발 위치에서 각 인물의 실제 키를 빼야 높은 지형의 장신 동료도 화면에 들어온다.
const CAST_VERTICAL_MARGIN = .11;
const CAST_HORIZONTAL_MARGIN = .34;
const CAST_ZOOM_CLEARANCE = .02;

export function fitStoryCastZoom(castGroundPoints, viewportPixelWidth, viewportPixelHeight, referenceBodyHeight) {
  const castHorizontalPositions = castGroundPoints.map(point => point.x);
  const highestCastHead = Math.min(...castGroundPoints.map(point => point.y - (point.bodyHeight ?? referenceBodyHeight)));
  const lowestCastFoot = Math.max(...castGroundPoints.map(point => point.y));
  const castHorizontalSpan = Math.max(...castHorizontalPositions) - Math.min(...castHorizontalPositions);
  return Math.min(
    viewportPixelWidth / (castHorizontalSpan + referenceBodyHeight * (2 * CAST_HORIZONTAL_MARGIN + CAST_ZOOM_CLEARANCE)),
    viewportPixelHeight / (lowestCastFoot - highestCastHead + referenceBodyHeight * (2 * CAST_VERTICAL_MARGIN + CAST_ZOOM_CLEARANCE)),
  );
}

// 상단 순서표와 하단 지도 조작부를 피하면서 양 진영의 양끝을 같은 비중으로 담는다.
const OPENING_ROSTER_WIDTH_RATIO = 0.90;
const OPENING_ROSTER_HEIGHT_RATIO = 0.72;

export function frameOpeningFormation(projectedUnitPositions, viewportPixelWidth, viewportPixelHeight, referenceBodyHeight, defaultCameraZoom) {
  if (!projectedUnitPositions.length || viewportPixelWidth <= 0 || viewportPixelHeight <= 0) return;
  const horizontalFootPositions = projectedUnitPositions.map(unitGroundPoint => unitGroundPoint.x);
  const verticalFootPositions = projectedUnitPositions.map(unitGroundPoint => unitGroundPoint.y);
  const fittedFormationZoom = fitStoryCastZoom(projectedUnitPositions, viewportPixelWidth * OPENING_ROSTER_WIDTH_RATIO,
    viewportPixelHeight * OPENING_ROSTER_HEIGHT_RATIO, referenceBodyHeight);
  return {
    x: (Math.min(...horizontalFootPositions) + Math.max(...horizontalFootPositions)) / 2,
    y: (Math.min(...verticalFootPositions) + Math.max(...verticalFootPositions) - referenceBodyHeight) / 2,
    zoom: Math.min(defaultCameraZoom, fittedFormationZoom),
  };
}

function verticalCenterRange(castGroundPoint, viewportWorldHeight, referenceBodyHeight) {
  const actorBodyHeight = castGroundPoint.bodyHeight ?? referenceBodyHeight;
  const actorCenterY = castGroundPoint.y - actorBodyHeight / 2;
  const allowedVerticalOffset = Math.max(0, (viewportWorldHeight - actorBodyHeight) / 2 - referenceBodyHeight * CAST_VERTICAL_MARGIN);
  return [actorCenterY - allowedVerticalOffset, actorCenterY + allowedVerticalOffset];
}

export function frameCast(center, target, points, width, height, body) {
  const clamp=(value,min,max)=>Math.min(max,Math.max(min,value));
  const dx=Math.max(0,width/2-body*CAST_HORIZONTAL_MARGIN);
  let [minimumCenterY,maximumCenterY]=verticalCenterRange(target,height,body);
  // 먼 동료 때문에 주연이 화면 가장자리에 고정되지 않도록 추적 구간을 확보한다.
  const subjectHorizontalLimit=Math.min(dx,width*.14);
  let left=target.x-subjectHorizontalLimit,right=target.x+subjectHorizontalLimit;
  for(const p of points){
    const [actorMinimumY,actorMaximumY]=verticalCenterRange(p,height,body);
    if(p.x+dx<left || p.x-dx>right || actorMaximumY<minimumCenterY || actorMinimumY>maximumCenterY)continue;
    left=Math.max(left,p.x-dx);
    right=Math.min(right,p.x+dx);
    minimumCenterY=Math.max(minimumCenterY,actorMinimumY);
    maximumCenterY=Math.min(maximumCenterY,actorMaximumY);
  }
  return {x:clamp(center.x,left,right),y:clamp(center.y,minimumCenterY,maximumCenterY)};
}

// Test leg and shadow clearance at every waypoint, including the start and end.
export function obstructsCast(bounds,points,h){
  return points.some(({x,y})=>x+h*.18>bounds.left && x-h*.18<bounds.right &&
    y+h*.05>bounds.top && y-h*.25<bounds.bottom);
}
