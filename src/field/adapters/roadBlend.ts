import type Phaser from 'phaser';
// 이차 B-스플라인으로 인접 면의 끝값과 기울기를 맞춘다.
function blendRow(bits: number, x: number) {
  const left = .5 * (1-x)**2, right = .5 * x*x;
  return (bits & 1)*left + ((bits >> 1) & 1)*(1-left-right) + ((bits >> 2) & 1)*right;
}

export function roadCoverage(mask: number, x: number, y: number) {
  const top = .5 * (1-y)**2, bottom = .5 * y*y;
  return top*blendRow(mask,x) + (1-top-bottom)*blendRow(mask >> 3,x) + bottom*blendRow(mask >> 6,x);
}

export function composeBattleRoad(scene: Phaser.Scene, roadTexture:string, key:string, {mask, background}: {mask:number; background:string}) {
  if (scene.textures.exists(key)) return key;
  const size = 128;
  const texture = scene.textures.createCanvas(key, size, size);
  if (!texture) throw new Error('흙길 경계 합성 실패');
  const context = texture.context;
  const image = context.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const density = roadCoverage(mask, (x+.5)/size, (y+.5)/size);
      const t = Math.max(0, Math.min(1, (density-.32)/.36));
      image.data[(y*size+x)*4+3] = 255*t*t*(3-2*t);
    }
  }
  context.putImageData(image,0,0);
  context.save();
  context.globalCompositeOperation = 'source-in';
  context.drawImage(scene.textures.get(roadTexture).getSourceImage() as HTMLImageElement,0,0,size,size);
  context.globalCompositeOperation = 'destination-over';
  context.drawImage(scene.textures.get(background).getSourceImage() as HTMLImageElement,0,0,size,size);
  context.restore();
  texture.refresh();
  return key;
}
