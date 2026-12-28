/** 장면 키와 0부터 시작하는 대사 위치, 선택적인 구간별 자동 재생 설정. */
export interface ReadingBookmark {
  key: string;
  page: number;
  playback?: {scope: string; automatic: boolean; speed: number};
}

/** 문자열 책갈피를 읽고 쓰기 위한 최소 저장소 계약. */
export interface ReadingStorage {
  /** 저장 키에 대응하는 책갈피 문자열을 읽는다. 미저장 키는 null이다. */
  getItem(key: string): string | null;
  /** 저장 키의 책갈피를 새 문자열로 교체한다. */
  setItem(key: string, value: string): void;
}

/** 대사 진행을 유지할 메모리와 영속 저장소, 구간별 재생기 참조. */
export interface ReadingSession {
  playback?: ReadingPlayback;
  memory?: {current: ReadingBookmark | null};
  storage?: {
    key: string;
    /** 필요할 때 저장소를 연다. 접근 오류는 읽기 세션에서 처리한다. */
    open: () => ReadingStorage;
  };
}

function validPage(page: number): boolean {
  return Number.isSafeInteger(page) && page >= 0;
}

// 동일한 요청의 메모리 기록을 우선한다. 저장소 권한 거부와 손상된 기록은 첫 문장으로 복구한다.
/** 동일 키의 메모리 기록을 우선하는 복원·저장 함수를 만든다. 복원 실패 시 0으로 시작하며 영속 저장 실패 시 메모리를 유지한다. 잘못된 쪽 번호 저장은 RangeError를 낸다. */
export function openReading(key: string, {memory, storage, playback}: ReadingSession) {
  function load(): ReadingBookmark | undefined {
    if (memory?.current?.key === key && validPage(memory.current.page)) return memory.current;
    if (!storage) return;
    try {
      const raw = storage.open().getItem(storage.key);
      const bookmark = raw && JSON.parse(raw);
      if (bookmark?.key === key && validPage(bookmark.page)) return bookmark;
    } catch {
      return undefined;
    }
  }

  function restore(): number {
    const bookmark = load();
    if (bookmark?.playback) playback?.restoreSettings(bookmark.playback);
    return bookmark?.page ?? 0;
  }

  function save(page: number): void {
    if (!validPage(page)) throw new RangeError('대사 위치는 0 이상의 정수여야 합니다.');
    const bookmark: ReadingBookmark = {key, page};
    if (playback) {
      bookmark.playback = {scope: playback.scope, automatic: playback.automatic, speed: playback.speed};
    }
    if (memory) memory.current = bookmark;
    if (!storage) return;
    try {
      storage.open().setItem(storage.key, JSON.stringify(bookmark));
    } catch {
      // 영속 저장이 실패해도 현재 화면의 진행과 메모리 기록을 유지한다.
    }
  }

  return {
    /** 같은 장면의 재생 설정을 복원하고 대사 위치를 반환한다. 기록이 없으면 0이다. */
    restore,
    /** 0 이상의 안전한 정수 위치와 재생 설정을 메모리에 먼저 기록한 뒤 영속 저장을 시도한다. */
    save,
  };
}

// 마지막 문장 다음 위치는 원래 장면의 선택지나 액션을 표시하는 완료 상태다.
/** 0부터 시작하는 대사 위치와 현재 문장, 다음 위치를 반환한다. 잘못된 위치는 처음으로, 마지막을 넘긴 위치는 완료 상태로 맞춘다. */
export function readingFrame<T>(turns: readonly T[] | undefined, requestedPage: number) {
  const count = turns?.length ?? 0;
  const page = validPage(requestedPage) ? Math.min(requestedPage, count) : 0;
  return {page, turn: turns?.[page], nextPage: page < count ? page + 1 : null};
}

/** 기본 시간과 문자열 길이에 따른 시간(ms)을 더해 배속으로 나눈다. 유한한 양수 배속과 음이 아닌 유한한 시간만 허용한다. */
export function readingDelayMs(line: string, speed: number, baseMs = 1800, characterMs = 85) {
  if (!Number.isFinite(speed) || speed <= 0 || !Number.isFinite(baseMs) || baseMs < 0 ||
      !Number.isFinite(characterMs) || characterMs < 0) {
    throw new RangeError('재생 배속은 양수, 대기 시간은 0 이상이어야 합니다.');
  }
  return (baseMs + line.length * characterMs) / speed;
}

const readingSpeeds = [1, 1.5, 2] as const;

// 대사 화면이 교체되어도 같은 연출 구간에서는 설정만 이어받는다.
// 구간을 나가면 참조를 버리고, 새 구간은 수동 1배로 시작한다.
/** 같은 연출 구간의 여러 장면에서 공유하는 자동 진행 여부와 배속. */
export class ReadingPlayback {
  private speedIndex = 0;
  private playing = false;

  /** 지정한 연출 구간에서 수동 재생과 1배속으로 시작한다. */
  constructor(
    /** 장면이 바뀌어도 재생 설정을 공유하는 연출 구간의 식별자. */
    readonly scope: string
  ) {}

  /** 현재 구간이 자동으로 다음 문장으로 넘어가는지 나타낸다. */
  get automatic() { return this.playing; }
  /** 현재 재생 속도를 기본 속도의 배수로 반환한다. */
  get speed() { return readingSpeeds[this.speedIndex]; }

  // 잘못된 설정으로 자동 진행하지 않는다. 위치만 저장한 이전 책갈피도 사용할 수 있다.
  /** 같은 구간의 유효한 자동 재생 여부와 배속만 함께 복원한다. 값이 잘못되면 기존 설정을 유지한다. */
  restoreSettings(settings: NonNullable<ReadingBookmark['playback']>) {
    if (settings.scope !== this.scope || typeof settings.automatic !== 'boolean') return;
    const index = readingSpeeds.findIndex(speed => speed === settings.speed);
    if (index < 0) return;
    this.speedIndex = index;
    this.playing = settings.automatic;
  }

  /** 자동 진행 여부를 변경하고 변경된 값을 반환한다. */
  setAutomatic(enabled: boolean) {
    this.playing = enabled;
    return this.playing;
  }

  /** 1배·1.5배·2배 순서로 순환하고 변경된 배속을 반환한다. */
  cycleSpeed() {
    this.speedIndex = (this.speedIndex + 1) % readingSpeeds.length;
    return this.speed;
  }

  /** 같은 구간에서는 이전 재생기를 재사용한다. 구간이 바뀌면 새로 만들고 구간이 없으면 undefined를 반환한다. */
  static forScope(previous: ReadingPlayback | undefined, scope: string | undefined) {
    if (scope === undefined) return undefined;
    return previous?.scope === scope ? previous : new ReadingPlayback(scope);
  }
}
export * from './character.js';
