import { AnimationPlayer } from '../animationPlayer.js';
import type Phaser from 'phaser';
import { CellAnimation, type Direction } from '../cellAnimation.js';

const bindings = new WeakMap<Phaser.Textures.Texture, string>();
const frameName = (animation: CellAnimation, id: string) => `cell:${animation.data.animationId}@${animation.data.version}:${id}`;

/** 실제 이미지와 시트의 픽셀 크기가 다르면 진단용 Error를 반환하고 같으면 undefined를 반환한다. */
export function cellSheetMismatch(key:string, animation:CellAnimation, source:{width:number;height:number}) {
  const {animationId,version,sheet}=animation.data;
  if (source.width===sheet.width && source.height===sheet.height) return;
  return new Error(`로드된 시트와 애니메이션 크기가 다릅니다. ${key} (${animationId}@${version}) 기대 ${sheet.width}×${sheet.height}, 실제 ${source.width}×${source.height}`);
}

/** 이미 로드한 시트를 명시된 프레임으로 등록한다. 텍스처나 누락 방향을 대체하지 않는다. */
export function bindCellTexture(scene: Phaser.Scene, key: string, animation: CellAnimation) {
  if (!scene.textures.exists(key)) throw new Error(`셀 애니메이션 이미지가 로드되지 않았습니다: ${key}`);
  const texture = scene.textures.get(key), source = texture.getSourceImage();
  const mismatch=cellSheetMismatch(key,animation,source);
  if (mismatch) throw mismatch;
  const signature = JSON.stringify(animation.data), bound = bindings.get(texture);
  if (bound !== undefined) {
    if (bound !== signature) throw new Error('같은 텍스처의 셀 애니메이션 계약을 바꿀 수 없습니다.');
    return;
  }
  for (const frame of animation.data.frames)
    if (texture.has(frameName(animation, frame.frameId))) throw new Error('셀 프레임 이름이 기존 텍스처와 충돌합니다.');
  for (const frame of animation.data.frames) {
    const { x, y, width, height } = frame.rect;
    if (!texture.add(frameName(animation, frame.frameId), 0, x, y, width, height)) throw new Error('셀 프레임 등록에 실패했습니다.');
  }
  bindings.set(texture, signature);
}

type Options = { x: number; y: number; scale: number; action: string; direction: Direction };
/** 맵과 전투가 공유할 표현 전용 어댑터. image 위치·깊이는 호출자가 관리한다. */
export class CellActor {
  /** 현재 셀을 표시하는 Phaser 이미지. */
  readonly image: Phaser.GameObjects.Image;
  private readonly player: AnimationPlayer;
  private updatedAt: number;
  private disposed = false;
  private advance = (now: number) => this.update(now);
  private shutdown = () => this.destroy();
  private detach = () => {
    if (this.disposed) return;
    this.disposed = true;
    this.scene.events.off('update', this.advance);
    this.scene.events.off('shutdown', this.shutdown);
  };
  /** 장면의 텍스처에 셀을 등록하고 이미지를 만든다. 미로딩·크기 불일치·프레임 충돌 시 예외를 낸다. */
  constructor(private scene: Phaser.Scene, private key: string,
    /** 현재 텍스처에 바인딩된 클립과 셀 프레임의 조회기. */
    readonly animation: CellAnimation, options: Options) {
    if (![options.x, options.y, options.scale, scene.time.now].every(Number.isFinite) || options.scale <= 0)
      throw new Error('셀 개체의 위치·크기·시각이 올바르지 않습니다.');
    this.player = new AnimationPlayer(animation, animation.clip(options.action, options.direction));
    this.updatedAt = scene.time.now;
    bindCellTexture(scene, key, animation);
    this.image = scene.add.image(options.x, options.y, key).setScale(options.scale);
    this.image.once('destroy', this.detach);
    this.scene.events.on('update', this.advance);
    this.scene.events.once('shutdown', this.shutdown);
    this.update(this.updatedAt);
  }
  /** 동작과 방향으로 클립을 선택한다. 같은 클립을 처음부터 재생하려면 restart를 켠다. 제거 후 호출하면 실패한다. */
  play(action: string, direction: Direction, restart = false) {
    if (this.disposed) throw new Error('제거된 셀 개체는 재생할 수 없습니다.');
    const next = this.animation.clip(action, direction);
    this.advanceTo(this.scene.time.now);
    if (restart) this.player.interrupt(next);
    else this.player.play(next);
    this.renderFrame();
  }

  /** 장면 시각(ms)은 단조 증가해야 한다. 제거한 개체는 건너뛴다. */
  update(now: number) {
    if (this.disposed) return;
    this.advanceTo(now);
    this.renderFrame();
  }

  private advanceTo(now: number) {
    this.player.update(now - this.updatedAt);
    this.updatedAt = now;
  }

  private renderFrame() {
    const {frame} = this.player.getState();
    this.image.setTexture(this.key, frameName(this.animation, frame.frameId))
      .setOrigin(frame.anchor.x / frame.rect.width, frame.anchor.y / frame.rect.height);
  }
  /** 표시 이미지를 해제한다. 여러 번 호출해도 안전하다. */
  destroy() {
    if (this.disposed) return;
    this.detach();
    this.image.destroy();
  }
}
