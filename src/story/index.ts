export interface ReadingBookmark {
  key: string;
  page: number;
}

export interface ReadingStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export interface ReadingSession {
  memory?: {current: ReadingBookmark | null};
  storage?: {key: string; open: () => ReadingStorage};
}

function validPage(page: number): boolean {
  return Number.isSafeInteger(page) && page >= 0;
}

// 동일한 요청의 메모리 기록을 우선한다. 저장소 권한 거부와 손상된 기록은 첫 문장으로 복구한다.
export function openReading(key: string, {memory, storage}: ReadingSession) {
  function restore(): number {
    if (memory?.current?.key === key && validPage(memory.current.page)) return memory.current.page;
    if (!storage) return 0;
    try {
      const raw = storage.open().getItem(storage.key);
      const bookmark = raw && JSON.parse(raw);
      return bookmark?.key === key && validPage(bookmark.page) ? bookmark.page : 0;
    } catch {
      return 0;
    }
  }

  function save(page: number): void {
    if (!validPage(page)) throw new RangeError('대사 위치는 0 이상의 정수여야 합니다.');
    const bookmark = {key, page};
    if (memory) memory.current = bookmark;
    if (!storage) return;
    try {
      storage.open().setItem(storage.key, JSON.stringify(bookmark));
    } catch {
      // 영속 저장이 실패해도 현재 화면의 진행과 메모리 기록을 유지한다.
    }
  }

  return {restore, save};
}

// 마지막 문장 다음 위치는 원래 장면의 선택지나 액션을 표시하는 완료 상태다.
export function readingFrame<T>(turns: readonly T[] | undefined, requestedPage: number) {
  const count = turns?.length ?? 0;
  const page = validPage(requestedPage) ? Math.min(requestedPage, count) : 0;
  return {page, turn: turns?.[page], nextPage: page < count ? page + 1 : null};
}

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
export class ReadingPlayback {
  private speedIndex = 0;
  private playing = false;

  constructor(readonly scope: string) {}

  get automatic() { return this.playing; }
  get speed() { return readingSpeeds[this.speedIndex]; }

  setAutomatic(enabled: boolean) {
    this.playing = enabled;
    return this.playing;
  }

  cycleSpeed() {
    this.speedIndex = (this.speedIndex + 1) % readingSpeeds.length;
    return this.speed;
  }

  static forScope(previous: ReadingPlayback | undefined, scope: string | undefined) {
    if (scope === undefined) return undefined;
    return previous?.scope === scope ? previous : new ReadingPlayback(scope);
  }
}
