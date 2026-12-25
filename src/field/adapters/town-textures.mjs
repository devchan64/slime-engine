// 확대 시에도 타일 윤곽을 유지하고 인접 프레임의 색 번짐을 막는다.
const SCALE = 2;
const BORDER = 2;
const MAX_SIDE = 2048;
const terrainByScene = new WeakMap();

function canBake(scene, width, height) {
  return scene.make?.renderTexture && scene.game?.renderer?.gl &&
    Number.isInteger(width) && Number.isInteger(height) &&
    width > 0 && height > 0 && width <= MAX_SIDE && height <= MAX_SIDE;
}

// 화면에 남은 마지막 조각이 텍스처를 소유한다. 컨텍스트 복원 시 픽셀을 다시 채운다.
function bake(scene, width, height, draw, dispose) {
  const target = scene.make.renderTexture({width, height}, false);
  const renderer = scene.game.renderer;
  const restore = () => {
    target.clear();
    draw(target);
  };
  try {
    draw(target);
  } catch (error) {
    target.destroy();
    throw error;
  }
  renderer.on('restorewebgl', restore);
  let references = 0;
  return {
    texture:target.texture,
    place(center, depth, frame) {
      const image = scene.add.image(center.x, center.y, target.texture, frame)
        .setScale(1 / SCALE).setDepth(depth);
      references++;
      image.once('destroy', () => {
        if (--references) return;
        renderer.off('restorewebgl', restore);
        target.destroy();
        dispose();
      });
      return image;
    }
  };
}

/** 기본 UV의 마름모만 공유한다. 경사면은 원래 메시 경로에 남긴다. */
export function townGround(scene, points, key, depth, options, createPanel) {
  const [north, east, south, west] = points;
  const width = options.tileWidth;
  const height = options.tileHeight;
  const center = {x:north.x, y:east.y};
  if (!canBake(scene, width*SCALE, height*SCALE) ||
      south.x !== center.x || west.y !== center.y ||
      north.y !== center.y-height/2 || south.y !== center.y+height/2 ||
      east.x !== center.x+width/2 || west.x !== center.x-width/2) return null;

  if (!terrainByScene.has(scene)) terrainByScene.set(scene, new WeakMap());
  const terrain = terrainByScene.get(scene);
  const source = scene.textures.get(key);
  if (!terrain.has(source)) terrain.set(source, new Map());
  const sizes = terrain.get(source);
  const size = width+'x'+height;
  if (!sizes.has(size)) {
    const draw = target => {
      const panel = createPanel(scene, points, key, depth);
      try {
        panel.preUpdate(0, 0);
        target.draw(panel.setScale(SCALE), width*SCALE/2, height*SCALE/2);
      } finally {
        panel.destroy();
      }
    };
    sizes.set(size, bake(scene, width*SCALE, height*SCALE, draw, () => sizes.delete(size)));
  }
  return sizes.get(size).place(center, depth);
}

/** 건물별로 잘라 둔 그림자를 한 장에 저장하되 칸별 깊이와 가림 순서를 보존한다. */
export function townShadowTiles(scene, graphics, centers, width, height) {
  if (!graphics.length || graphics.length !== centers.length) return graphics;
  const strideX = width*SCALE + BORDER*2;
  const strideY = height*SCALE + BORDER*2;
  const columns = Math.ceil(Math.sqrt(graphics.length * strideY / strideX));
  const rows = Math.ceil(graphics.length / columns);
  if (!canBake(scene, columns*strideX, rows*strideY)) return graphics;
  const cells = centers.map((center, index) => ({
    center, x:index%columns*strideX+BORDER, y:Math.floor(index/columns)*strideY+BORDER,
    frame:String(index)
  }));
  const draw = target => {
    target.beginDraw();
    try {
      cells.forEach(({center,x,y}, index) => {
        const graphic = graphics[index];
        graphic.setScale(SCALE);
        target.batchDraw(graphic, x+(width/2-center.x)*SCALE, y+(height/2-center.y)*SCALE);
      });
    } finally {
      target.endDraw();
      for (const graphic of graphics) graphic.setScale(1);
    }
  };
  const atlas = bake(scene, columns*strideX, rows*strideY, draw, () => {
    for (const graphic of graphics) graphic.destroy();
  });
  return cells.map(({center,x,y,frame}, index) => {
    const graphic = graphics[index];
    graphic.removeFromDisplayList();
    atlas.texture.add(frame, 0, x, y, width*SCALE, height*SCALE);
    return atlas.place(center, graphic.depth, frame);
  });
}
