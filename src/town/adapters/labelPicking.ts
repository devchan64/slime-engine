import type Phaser from 'phaser';
type Point = {x:number; y:number};
type Label = {plate:Phaser.GameObjects.Graphics;container:Phaser.GameObjects.Container};

export function transformLabelOutline(outline:readonly Point[],[a,b,c,d,tx,ty]:readonly number[]){
  return outline.map(({x,y}) => ({x:a*x+c*y+tx, y:b*x+d*y+ty}));
}

export function visibleLabelTransform({plate, container}:Label) {
  const marker = container.parentContainer;
  if (!marker || plate.parentContainer !== container ||
      [marker, container, plate].some(item => !item.visible || !item.active || item.alpha <= 0)) return;
  const matrix = plate.getWorldTransformMatrix();
  return [matrix.a, matrix.b, matrix.c, matrix.d, matrix.tx, matrix.ty];
}

// 볼록한 명패의 채움 영역만 사용한다. 테두리와 모서리 바깥은 기존 판정에 맡긴다.
export function insideLabelOutline(point:Point, outline:readonly Point[]) {
  if (outline.length < 3) return false;
  let polygonWindingDirection = 0;
  for (const [index, a] of outline.entries()) {
    const b = outline[(index + 1) % outline.length];
    if (a.x === b.x && a.y === b.y) continue;
    const edgeWindingDirection = Math.sign((b.x-a.x)*(point.y-a.y) - (b.y-a.y)*(point.x-a.x));
    if (!edgeWindingDirection || (polygonWindingDirection && edgeWindingDirection !== polygonWindingDirection)) return false;
    polygonWindingDirection = edgeWindingDirection;
  }
  return polygonWindingDirection !== 0;
}
