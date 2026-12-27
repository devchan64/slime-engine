import {BATTLE_OUTCOME} from '../presentationCodes.js';
import type Phaser from 'phaser';
import {samplePresentationResultTransition, type PresentationHitResult} from '../actionTimeline.js';

const RESULT_LABEL = 'label';
const RESULT_DAMAGE = 'damage';

/** 타격 직전과 직후의 체력 및 체력 상한. */
export type BattleHealthChange = {hp:number; maxHp:number; previousHitPoints:number};
/** 타격 결과를 표시 조각과 체력 문자열로 바꾸는 호출자 제공 서식 함수. */
export type BattleResultText = {
  /** 타격 결과를 이름표와 피해·회복 수치 조각으로 구분한다. */
  parts(result:PresentationHitResult): {kind:'label'|'damage'|'healing'; value:string; exit?:boolean}[];
  /** 현재 체력과 최대 체력을 표시 문자열로 변환한다. */
  health(hp:number, maxHp:number): string;
};

const RESULT_TEXT_STYLE = {
  numberSize:20, labelSize:14, gap:4, stroke:2, rise:8,
  damage:'#fff3d2', healing:'#bcffdc', label:'#ffffff', outline:'#07131b',
} as const;

type VisibleResultRow = {
  object:Phaser.GameObjects.Container; started:number; left:number; bottom:number;
  width:number; height:number; rise:number; displayScale:number; extraHoldMs:number; lostHealthSegment?:Phaser.GameObjects.Rectangle;
};

/** 글자의 수명은 액션 배속·객체 수명과 독립적이다. 좌표는 최초 표시 시의 화면 픽셀로 보관한다. */
export class BattleResultOverlay {
  private visibleResultRows = new Map<Phaser.GameObjects.GameObject, VisibleResultRow>();

  /** 결과 표시를 추가할 장면과 깊이, 문자열 서식을 연결한다. */
  constructor(private scene:Phaser.Scene, private depth:number, private text:BattleResultText) {}

  /** 해당 장면 객체를 이 오버레이가 현재 관리하는지 확인한다. */
  owns(object:Phaser.GameObjects.GameObject) { return this.visibleResultRows.has(object); }

  /** 월드 좌표(px)에 타격 결과를 추가하고 전달한 시각(ms)부터 표시한다. */
  show(result:PresentationHitResult, worldX:number, worldY:number, timestamp:number, hitHealthChange?:BattleHealthChange) {
    const parts = this.text.parts(result);
    if (!parts.length) return;
    const camera = this.scene.cameras.main;
    const origin = camera.getWorldPoint(0, 0);
    const style = RESULT_TEXT_STYLE;
    const object = this.scene.add.container().setDepth(this.depth).setAlpha(0);
    const showExitBadge = result.targetHealthDepleted === true && !result.visualOnly;
    const hasDamageValue = (result.damage ?? 0) > 0 && result.outcome !== BATTLE_OUTCOME.miss && result.outcome !== BATTLE_OUTCOME.immune;
    const guarded = result.outcome === BATTLE_OUTCOME.guarded;
    const showHitBadge = showExitBadge || hasDamageValue || guarded;
    const hitBadgePadding = showHitBadge ? 8 : 0;
    const healthRowHeight = hitHealthChange ? 28 : 0;
    const canvasDisplayWidth = this.scene.game.canvas.clientWidth || camera.width;
    const hitTextResolution = Math.max(1, window.devicePixelRatio, camera.width / canvasDisplayWidth);
    let lostHealthSegment:Phaser.GameObjects.Rectangle|undefined;
    let width = 0, height = 0;
    for (const part of parts) {
      const label = part.kind === RESULT_LABEL;
      const isExitLabel = part.exit === true;
      const isDamageText = part.kind === RESULT_DAMAGE && hasDamageValue;
      const hitResultText = isDamageText ? '−' + part.value : part.value;
      const text = this.scene.add.text(width + hitBadgePadding, -hitBadgePadding-healthRowHeight, hitResultText, {
        fontFamily:'sans-serif', fontSize:(isDamageText ? 24 : isExitLabel ? 20 : label ? style.labelSize : style.numberSize) + 'px',
        fontStyle:label && !showHitBadge ? 'normal' : 'bold', color:isExitLabel ? '#ffda85' : isDamageText ? '#ff9684' : guarded && label ? '#99f5ff' : style[part.kind],
        stroke:style.outline, strokeThickness:style.stroke,
      }).setOrigin(0, 1).setResolution(hitTextResolution);
      object.add(text);
      width += text.width + style.gap;
      height = Math.max(height, text.height);
    }
    width -= style.gap;
    if (hitHealthChange) {
      const {hp,maxHp,previousHitPoints} = hitHealthChange;
      const remainingHealthText = this.scene.add.text(hitBadgePadding,-hitBadgePadding-7,this.text.health(hp,maxHp),{
        fontFamily:'sans-serif',fontSize:'14px',fontStyle:'bold',color:'#ffffff',
      }).setOrigin(0,1).setResolution(hitTextResolution);
      width = Math.max(width,remainingHealthText.width,100);
      const healthBarStart = width * hp / maxHp;
      const healthBarBottom = -hitBadgePadding;
      object.add(remainingHealthText);
      object.add(this.scene.add.rectangle(hitBadgePadding,healthBarBottom,width,5,0x41505b).setOrigin(0,1));
      if (hp > 0) object.add(this.scene.add.rectangle(hitBadgePadding,healthBarBottom,healthBarStart,5,
        hp/maxHp <= 0.25 ? 0xff8575 : 0x61e1c0).setOrigin(0,1));
      lostHealthSegment = this.scene.add.rectangle(hitBadgePadding+healthBarStart,healthBarBottom,
        width*(previousHitPoints-hp)/maxHp,5,0xffc36a).setOrigin(0,1);
      object.add(lostHealthSegment);
    }
    width += 2 * hitBadgePadding;
    height += 2 * hitBadgePadding + healthRowHeight;
    // 고해상도 캔버스에서도 CSS 픽셀 기준으로 읽히도록 확대하되 화면 폭을 넘지 않는다.
    const displayScale = showHitBadge ? Math.min(camera.width / canvasDisplayWidth, camera.width / width, camera.height / height) : 1;
    if (showHitBadge) {
      const hitBadgeBackground = this.scene.add.graphics();
      hitBadgeBackground.fillStyle(0x101a21,0.94).fillRoundedRect(0,-height,width,height,7);
      hitBadgeBackground.lineStyle(1,showExitBadge ? 0xffce74 : guarded ? 0x54dce7 : 0xda7969,0.9).strokeRoundedRect(1,1-height,width-2,height-2,6);
      object.addAt(hitBadgeBackground,0);
    }
    width *= displayScale;
    height *= displayScale;
    const left = Math.max(0, Math.min(camera.width - width, (worldX - origin.x) * camera.zoom - width / 2));
    const rise = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : style.rise;
    const minBottom = height + rise;
    const preferred = Math.max(minBottom, Math.min(camera.height, (worldY - origin.y) * camera.zoom));
    const occupied = [...this.visibleResultRows.values()].filter(row => left < row.left + row.width && left + width > row.left);
    // 머리 위를 먼저 사용하고 위쪽 경계에서는 아래쪽의 빈 줄을 찾는다.
    const candidates = [preferred, ...occupied.map(row => row.bottom - row.height - row.rise - style.gap).sort((a,b)=>b-a),
      ...occupied.map(row => row.bottom + minBottom + style.gap).sort((a,b)=>a-b)];
    const bottom = candidates.find(y => y >= minBottom && y <= camera.height &&
      occupied.every(row => y <= row.bottom - row.height - row.rise - style.gap || y - minBottom >= row.bottom + style.gap)) ?? preferred;
    this.visibleResultRows.set(object, {object, started:timestamp, left, bottom, width, height, rise, displayScale, lostHealthSegment, extraHoldMs:showExitBadge ? 600 : hasDamageValue ? 350 : 0});
  }

  /** 현재 시각(ms)에 따라 결과 행을 이동하고 만료된 행을 해제한다. */
  update(timestamp:number) {
    const camera = this.scene.cameras.main;
    for (const row of this.visibleResultRows.values()) {
      const {alpha, riseProgress} = samplePresentationResultTransition(timestamp - row.started, row.extraHoldMs);
      if (riseProgress === 1) {
        row.object.destroy();
        this.visibleResultRows.delete(row.object);
        continue;
      }
      if (row.lostHealthSegment) {
        const lossProgressRatio = Math.min(1,Math.max(0,(timestamp-row.started-150)/400));
        row.lostHealthSegment.scaleX = (1-lossProgressRatio)**2;
      }
      const position = camera.getWorldPoint(row.left, row.bottom - row.rise * riseProgress);
      row.object.setPosition(position.x, position.y).setScale(row.displayScale / camera.zoom).setAlpha(alpha);
    }
  }

  /** 화면에 남은 결과 행과 관리 기록을 모두 제거한다. */
  clear() {
    for (const row of this.visibleResultRows.values()) row.object.destroy();
    this.visibleResultRows.clear();
  }
}
