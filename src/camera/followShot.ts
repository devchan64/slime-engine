type WorldPoint={x:number;y:number};
// Keep a follow shot inside the viewport from its first frame. The anchor is at the feet.
export function followShotCenter(start:WorldPoint, target:WorldPoint, t:number, width:number, height:number, bodyHeight:number) {
  const margin = bodyHeight * .12;
  const halfX = Math.max(0, width / 2 - bodyHeight / 2 - margin);
  const halfY = Math.max(0, (height - bodyHeight) / 2 - margin);
  const limit = (value:number, radius:number) => Math.max(-radius, Math.min(radius, value));
  const offsetX = limit(start.x - target.x, halfX);
  const offsetY = limit(start.y - target.y + bodyHeight / 2, halfY) - bodyHeight / 2;
  return {
    x: target.x + offsetX * (1 - t),
    y: target.y + offsetY * (1 - t) + Math.min(0, halfY - bodyHeight / 2) * t,
  };
}
