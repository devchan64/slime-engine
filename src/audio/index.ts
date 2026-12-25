import {createAudio, currentPage} from './adapters/browser.js';
/** 반복 음원의 대기·재생·권한 차단·오류 상태 값. */
export const MusicStatus = {
  idle: 'idle', playing: 'playing', blocked: 'blocked', error: 'error',
} as const;
/** 음악 재생기가 외부에 알리는 상태 값의 합집합. */
export type MusicStatus = typeof MusicStatus[keyof typeof MusicStatus];

const Events = {pointer: 'pointerdown', key: 'keydown', visibility: 'visibilitychange'} as const;
const PlayError = {blocked: 'NotAllowedError', aborted: 'AbortError'} as const;

/** 한 화면에서 하나의 반복 음원을 관리한다. 소유 화면이 사라질 때 dispose를 호출한다. */
export function createMusicPlayer(onStatus: (status: MusicStatus) => void,
  audio = createAudio(), page = currentPage()) {
  let source = '';
  let disposed = false;
  let pending: symbol | null = null;
  let status: MusicStatus = MusicStatus.idle;

  function report(next: MusicStatus) {
    if (disposed || next === status) return;
    status = next;
    onStatus(next);
  }

  function pause() {
    pending = null;
    audio.pause();
    report(MusicStatus.idle);
  }

  // 같은 URL로 돌아온 뒤에도 이전 play()의 늦은 성공·실패가 현재 상태를 덮지 않는다.
  async function resume() {
    if (disposed || !source || pending || !audio.paused || audio.volume === 0 || page.hidden || audio.error) return;
    const request = Symbol();
    pending = request;
    try {
      await audio.play();
    } catch (error) {
      if (pending !== request) return;
      pending = null;
      const name = error instanceof Error ? error.name : undefined;
      if (name === PlayError.blocked) report(MusicStatus.blocked);
      else if (name === PlayError.aborted) report(MusicStatus.idle);
      else report(MusicStatus.error);
      return;
    }
    if (pending !== request) return;
    pending = null;
    report(MusicStatus.playing);
  }

  function syncVisibility() {
    if (status === MusicStatus.error) return;
    if (page.hidden) pause();
    else void resume();
  }

  /** 빈 URL은 음원을 해제한다. 음량은 0~1이며 0에서는 재생 위치를 보존한다. */
  function update(url: string, volume: number) {
    if (disposed) return;
    if (!Number.isFinite(volume) || volume < 0 || volume > 1) throw new RangeError('음량 범위는 0~1입니다.');
    audio.volume = volume;
    if (source !== url) {
      pause();
      source = url;
      if (url) audio.src = url;
      else audio.removeAttribute('src');
      audio.load();
    }
    if (status === MusicStatus.error) return;
    if (volume === 0) pause();
    else void resume();
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    page.removeEventListener(Events.pointer, resume);
    page.removeEventListener(Events.key, resume);
    page.removeEventListener(Events.visibility, syncVisibility);
    audio.onerror = null;
    pause();
    audio.removeAttribute('src');
    audio.load();
  }

  audio.loop = true;
  audio.preload = 'none';
  audio.onerror = () => {
    if (!source || !audio.error) return;
    pending = null;
    report(MusicStatus.error);
  };
  page.addEventListener(Events.pointer, resume);
  page.addEventListener(Events.key, resume);
  page.addEventListener(Events.visibility, syncVisibility);
  return {
    /** 음원 URL과 음량을 적용한다. 0은 일시정지이며 0~1 밖의 음량은 RangeError를 낸다. */
    update,
    /** 현재 페이지에서 재생할 수 있으면 재생을 시도하고 권한 차단이나 실패를 상태로 알린다. */
    resume,
    /** 페이지 이벤트를 분리하고 음원을 비운다. 이후 업데이트는 무시한다. */
    dispose,
  };
}
