import type {CellAnimation, CellFrameMarker} from './cellAnimation.js';

const CLIP_COMPLETE = 'complete';
const LOOP_COMPLETE = 'loop';
type Position = ReturnType<CellAnimation['locate']>;
export type PlaybackEvent = CellFrameMarker | {clipId: string; type: typeof CLIP_COMPLETE | typeof LOOP_COMPLETE};

/** 단일 시트의 재생 상태. update에는 절대 시각 대신 직전 갱신 이후의 밀리초를 전달한다. */
export class AnimationPlayer {
  private position: Position;
  private pending: string[] = [];
  private paused = false;
  private speed = 1;
  private entering = true;

  constructor(readonly animation: CellAnimation, clipId: string) {
    this.position = animation.locate(clipId, 0);
  }

  getState() {
    return {...this.position, paused: this.paused, speed: this.speed};
  }

  /** 같은 클립은 이어간다. 다른 클립으로 바꾸면 기존 예약을 취소한다. */
  play(clipId: string) {
    if (clipId !== this.position.clipId) this.interrupt(clipId);
  }

  restart() { this.interrupt(this.position.clipId); }

  interrupt(clipId: string) {
    this.position = this.animation.locate(clipId, 0);
    this.clearQueue();
    this.entering = true;
  }

  /** 다음 경계에서 자동 연결이나 반복보다 예약을 우선한다. 이미 끝났으면 즉시 시작한다. */
  queue(clipId: string) {
    this.animation.timeline(clipId);
    if (this.position.completed) this.interrupt(clipId);
    else this.pending.push(clipId);
  }

  clearQueue() { this.pending = []; }
  pause() { this.paused = true; }
  resume() { this.paused = false; }

  setSpeed(speed: number) {
    if (!Number.isFinite(speed) || speed <= 0) throw new Error('재생 배속은 유한한 양수여야 합니다.');
    this.speed = speed;
  }

  /** 현재 클립 시작 기준으로 자동 연결을 따라 탐색한다. 예약과 지나간 이벤트는 버린다. */
  seek(elapsedMs: number) {
    this.position = this.animation.locate(this.position.clipId, elapsedMs);
    this.clearQueue();
    this.entering = false;
  }

  /** 이벤트를 소비하지 않는 렌더러는 긴 지연에도 반복 횟수만큼 순회하지 않는다. */
  update(deltaMs: number): Iterable<PlaybackEvent> {
    const start = this.position;
    const elapsed = start.elapsedMs + deltaMs * this.speed;
    if (!Number.isFinite(deltaMs) || deltaMs < 0 || elapsed > Number.MAX_SAFE_INTEGER)
      throw new Error('재생 시간 증가량이 올바르지 않습니다.');
    if (this.paused || start.completed) return [];

    let clipId = start.clipId;
    let remaining = elapsed;
    let consumed = 0;
    for (const next of this.pending) {
      const {duration} = this.animation.timeline(clipId);
      if (remaining < duration) break;
      remaining -= duration;
      clipId = next;
      consumed++;
    }
    this.position = this.animation.locate(clipId, remaining);
    const events = this.crossedEvents(start, elapsed, this.entering, this.pending.splice(0, consumed));
    this.entering = false;
    return events;
  }

  /** 각 경계에서 이전 클립 종료를 먼저 알리고 새 클립의 0번 마커를 한 번 전달한다. */
  private *crossedEvents(start: Position, elapsed: number, entering: boolean, queued: string[]): Generator<PlaybackEvent> {
    let previous = entering ? -1 : start.elapsedMs;
    let clipId = start.clipId;
    let index = 0;
    for (;;) {
      const {data, ends, duration} = this.animation.timeline(clipId);
      const markers = (this.animation.data.markers ?? []).filter(marker => marker.clipId === clipId);
      for (const marker of markers.sort((a,b) => a.frameIndex - b.frameIndex)) {
        const time = marker.frameIndex === 0 ? 0 : ends[marker.frameIndex - 1];
        if (previous < time && time <= elapsed) yield marker;
      }
      if (elapsed < duration) return;
      const next = queued[index++] ?? (data.loop ? clipId : data.nextClipId);
      yield {clipId, type: data.loop ? LOOP_COMPLETE : CLIP_COMPLETE};
      if (next === null) return;
      elapsed -= duration;
      previous = -1;
      clipId = next;
    }
  }
}
