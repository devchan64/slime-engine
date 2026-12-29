import {cacheStaticGraphicBounds} from './static-graphics.mjs';
// 확대 시에도 타일 윤곽을 유지하고 인접 프레임의 색 번짐을 막는다.
const SCALE = 2;
// 축소하거나 소수 좌표로 이동할 때 인접 마름모의 반투명 가장자리 사이로 배경이 비치지 않도록 한다.
const GROUND_OVERLAP_PIXELS = 1;
const BORDER = 2;
// WebGL 기본 한도 안에서 80×40 타일을 2배 해상도로 최대 288칸 묶는다.
const PAGE_SIDE = 2048;
const BEFORE_RENDER = 'prerender';
const RESTORE_WEBGL = 'restorewebgl';
const pagesByScene = new WeakMap();
const terrainByScene = new WeakMap();

function canBake(scene, width, height) {
  return scene.make?.renderTexture && scene.events?.once && scene.game?.renderer?.gl &&
    Number.isInteger(width) && Number.isInteger(height) &&
    width > 0 && height > 0 && width + BORDER*2 <= PAGE_SIDE && height + BORDER*2 <= PAGE_SIDE;
}

// 같은 크기의 지면과 그림자는 한 텍스처를 쓴다. 깊이 정렬은 개별 이미지에 맡긴다.
function createPage(scene, pages, width, height, singleFrame) {
  const strideX = width + BORDER*2;
  const strideY = height + BORDER*2;
  const columns = singleFrame ? 1 : Math.floor(PAGE_SIDE / strideX);
  const rows = singleFrame ? 1 : Math.floor(PAGE_SIDE / strideY);
  const target = scene.make.renderTexture({width:columns*strideX, height:rows*strideY}, false);
  const renderer = scene.game.renderer;
  const slots = new Map();
  const free = Array.from({length:columns*rows}, (_, index) => columns*rows-1-index);
  let pending = false;

  // 한 프레임에 추가된 조각을 함께 그린다. 재사용한 칸의 이전 픽셀도 이때 지운다.
  function redraw() {
    pending = false;
    target.clear();
    target.beginDraw();
    try {
      for (const {draw,x,y} of slots.values()) draw(target, x, y);
    } finally {
      target.endDraw();
    }
  }

  function invalidate() {
    if (pending) return;
    pending = true;
    scene.events.once(BEFORE_RENDER, redraw);
  }

  function release(index) {
    slots.delete(index);
    free.push(index);
    if (slots.size) return;
    scene.events.off(BEFORE_RENDER, redraw);
    renderer.off(RESTORE_WEBGL, invalidate);
    pages.delete(page);
    target.destroy();
  }

  const page = {
    get hasSpace() { return free.length > 0; },
    reserve(draw) {
      const index = free.pop();
      const x = index%columns*strideX + BORDER;
      const y = Math.floor(index/columns)*strideY + BORDER;
      const frame = String(index);
      if (!target.texture.has(frame)) target.texture.add(frame, 0, x, y, width, height);
      slots.set(index, {draw, x:x+width/2, y:y+height/2});
      invalidate();
      return {texture:target.texture, frame, release:()=>release(index)};
    }
  };
  renderer.on(RESTORE_WEBGL, invalidate);
  pages.add(page);
  return page;
}

// 한 프레임을 여러 타일이 참조할 수 있다. 마지막 이미지가 사라지면 칸을 반환한다.
function bake(scene, width, height, draw, dispose, singleFrame = false) {
  if (!pagesByScene.has(scene)) pagesByScene.set(scene, new Map());
  const sizes = pagesByScene.get(scene);
  const size = width+'x'+height+(singleFrame ? '/grid' : '');
  if (!sizes.has(size)) sizes.set(size, new Set());
  const pages = sizes.get(size);
  const page = [...pages].find(candidate => candidate.hasSpace) ?? createPage(scene, pages, width, height, singleFrame);
  const slot = page.reserve(draw);
  let references = 0;
  return {
    place(center, depth, scale = 1 / SCALE) {
      const image = scene.add.image(center.x, center.y, slot.texture, slot.frame)
        .setScale(scale).setDepth(depth);
      const dx = width * scale / 2, dy = height * scale / 2;
      cacheStaticGraphicBounds(image, [{x:center.x-dx,y:center.y-dy},{x:center.x+dx,y:center.y+dy}]);
      references++;
      image.once('destroy', () => {
        if (--references) return;
        slot.release();
        if (!pages.size) sizes.delete(size);
        dispose();
      });
      return image;
    }
  };
}

/** 기본 UV의 마름모만 공유한다. 경사면은 원래 메시 경로에 남긴다. */
export function cachedGroundTile(scene, points, key, depth, options, createPanel) {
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
    const draw = (target, x, y) => {
      const panel = createPanel(scene, points, key, depth);
      try {
        panel.preUpdate(0, 0);
        target.batchDraw(panel.setScale(SCALE), x, y);
      } finally {
        panel.destroy();
      }
    };
    sizes.set(size, bake(scene, width*SCALE, height*SCALE, draw, () => sizes.delete(size)));
  }
  // 캐시의 위아래 한 픽셀씩을 더 덮되 원래 타일의 종횡비와 중심은 유지한다.
  const groundScale = (1 + 2 * GROUND_OVERLAP_PIXELS / (height * SCALE)) / SCALE;
  return sizes.get(size).place(center, depth, groundScale);
}

/** 건물과 소품의 그림자 조각을 공유 페이지에 배치하되 칸별 깊이는 보존한다. */
export function cacheShadowTiles(scene, graphics, centers, width, height) {
  if (!graphics.length || graphics.length !== centers.length ||
      !canBake(scene, width*SCALE, height*SCALE)) return graphics;
  return graphics.map((graphic, index) => {
    const center = centers[index];
    const draw = (target, x, y) => {
      graphic.setScale(SCALE);
      try {
        target.batchDraw(graphic, x-center.x*SCALE, y-center.y*SCALE);
      } finally {
        graphic.setScale(1);
      }
    };
    const tile = bake(scene, width*SCALE, height*SCALE, draw, () => graphic.destroy());
    graphic.removeFromDisplayList();
    return tile.place(center, graphic.depth);
  });
}

const gridsByScene = new WeakMap();
const GRID_PADDING = 2;

function strokeGrid(graphic, width, height, color) {
  const corners = [{x:0,y:-height/2},{x:width/2,y:0},{x:0,y:height/2},{x:-width/2,y:0}];
  graphic.lineStyle(1, color, 0.5);
  graphic.strokePoints(corners, true);
  return graphic;
}

/** 전투 격자 한 칸을 장면·크기·색별로 공유한다. 지형과 다른 깊이 및 선 바깥 여백을 유지한다. */
export function drawBattleGridTile(scene, center, dimensions, color, depth) {
  const {width,height} = dimensions;
  const frameWidth = (width + 2*GRID_PADDING)*SCALE;
  const frameHeight = (height + 2*GRID_PADDING)*SCALE;
  if (!canBake(scene, frameWidth, frameHeight) || !scene.make.graphics) {
    const graphic = scene.add.graphics().setPosition(center.x, center.y).setDepth(depth);
    return strokeGrid(graphic, width, height, color);
  }
  if (!gridsByScene.has(scene)) gridsByScene.set(scene, new Map());
  const grids = gridsByScene.get(scene);
  const key = [width,height,color].join('/');
  if (!grids.has(key)) {
    const draw = (target, x, y) => {
      const graphic = scene.make.graphics({}, false);
      try {
        strokeGrid(graphic, width, height, color);
        target.batchDraw(graphic.setScale(SCALE), x, y);
      } finally {
        graphic.destroy();
      }
    };
    grids.set(key, bake(scene, frameWidth, frameHeight, draw, () => grids.delete(key), true));
  }
  return grids.get(key).place(center, depth);
}
