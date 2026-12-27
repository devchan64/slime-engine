/** 공개 v2 셀 애니메이션 계약과 시간 기반 재생. 서버 상태를 변경하지 않는다. */
export const DOWN_LEFT = 'down_left';
export const DOWN_RIGHT = 'down_right';
const HIT_MARKER = 'hit';
const HURT_START_MARKER = 'hurtStart';
const HISTORY_VERSIONS: readonly string[] = ['v1', 'main'];
export const DIRECTIONS = [DOWN_LEFT, DOWN_RIGHT, 'up_left', 'up_right'] as const;
/** 쿼터뷰 시트에서 클립을 선택하는 네 대각 방향. */
export type Direction = typeof DIRECTIONS[number];
/** 시트에서 잘라낼 픽셀 영역과 셀 내부 기준점. */
export type CellFrame = { frameId: string; rect: { x: number; y: number; width: number; height: number }; anchor: { x: number; y: number } };
/** 동작과 방향별 프레임 순서, 유지 시간(ms), 반복 및 종료 후 전환 규칙. */
export type CellClip = { clipId: string; action: string; direction: Direction; frames: { frameId: string; durationMs: number }[]; loop: boolean; nextClipId: string | null };
/** 클립 내 0부터 시작하는 프레임 번호에 연결한 타격 또는 피격 시작 신호. */
export type CellFrameMarker = {clipId:string;frameIndex:number;type:typeof HIT_MARKER | typeof HURT_START_MARKER};
/** 시트 규격과 프레임, 동작별 클립, 선택적 마커를 포함한 애니메이션 원본. */
export type CellAnimationData = { animationId: string; version: string; historyId?: string; sheet: { width: number; height: number }; frames: CellFrame[]; clips: CellClip[]; fps?:number; markers?:CellFrameMarker[] };
/** 클립의 첫 명중 마커. 마커가 없는 기존 시트는 기존 타이밍을 사용한다. */
export function firstHitMarkerFrame(data:CellAnimationData,clipId:string):number|undefined {
  const indices=(data.markers??[]).filter(marker=>marker.clipId===clipId&&marker.type === HIT_MARKER).map(marker=>marker.frameIndex);
  return indices.length?Math.min(...indices):undefined;
}
/** 지정 클립의 타격 프레임 번호를 오름차순으로 반환한다. 마커가 없으면 빈 배열이다. */
export function hitMarkerFrames(data:CellAnimationData,clipId:string):number[] {
  return (data.markers??[]).filter(marker=>marker.clipId===clipId&&marker.type === HIT_MARKER).map(marker=>marker.frameIndex).sort((a,b)=>a-b);
}
/** 피격 시작 마커 앞의 프레임 시간을 밀리초로 합산한다. 마커가 없으면 0이며 클립이 없으면 예외를 낸다. */
export function hurtMarkerOffset(data:CellAnimationData,clipId:string):number {
  const clip=data.clips.find(item=>item.clipId===clipId);
  if(!clip)throw Error('피격 마커의 클립이 없습니다.');
  const marker=data.markers?.find(item=>item.clipId===clipId&&item.type === HURT_START_MARKER);
  return marker?clip.frames.slice(0,marker.frameIndex).reduce((sum,item)=>sum+item.durationMs,0):0;
}
type RecordValue = Record<string, unknown>;
function object(value: unknown, keys: string[], label: string): RecordValue {
  if (!value || typeof value !== 'object' || Array.isArray(value) || Object.keys(value).length !== keys.length || keys.some(key => !Object.hasOwn(value, key)))
    throw new Error(`${label}: 필드가 누락되었거나 알 수 없는 필드가 있습니다.`);
  return value as RecordValue;
}
function id(value: unknown): string {
  if (typeof value !== 'string' || value.trim() !== value || !/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(value)) throw new Error('관리 식별자 형식이 올바르지 않습니다.');
  return value;
}
function integer(value: unknown, minimum = 0): number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < minimum) throw new Error('안전한 정수 범위의 값이 필요합니다.');
  return value;
}
function list(value: unknown): unknown[] {
  if (!Array.isArray(value) || !value.length) throw new Error('비어 있지 않은 목록이 필요합니다.');
  return value;
}
function freeze<T>(value: T): T {
  if (value && typeof value === 'object') {
    for (const child of Object.values(value)) freeze(child);
    Object.freeze(value);
  }
  return value;
}

/** 영역·방향·참조·시간·마커를 검사해 동결한 복사본을 반환한다. 계약 위반 시 예외를 낸다. */
export function validateCellAnimation(value: unknown): CellAnimationData {
  const hasMarkers=!!value&&typeof value==='object'&&Object.hasOwn(value,'markers');
  const hasPlaybackFps=!!value&&typeof value==='object'&&Object.hasOwn(value,'fps');
  const hasHistory=!!value&&typeof value==='object'&&Object.hasOwn(value,'historyId');
  const data = object(value, ['animationId','version',...(hasHistory?['historyId']:[]),'sheet','frames','clips',...(hasMarkers?['markers']:[]),...(hasPlaybackFps?['fps']:[])], 'animation');
  if(hasHistory&&(typeof data.version !== 'string' || !HISTORY_VERSIONS.includes(data.version)||typeof data.historyId!=='string'||!/^[A-Za-z0-9_-]{1,80}$/.test(data.historyId)))
    throw new Error('확정 시트 이력 ID 오류');
  if(hasPlaybackFps)integer(data.fps,1);
  id(data.animationId); id(data.version);
  const sheet = object(data.sheet, ['width','height'], 'sheet');
  const width = integer(sheet.width, 1), height = integer(sheet.height, 1);
  const frames = new Map<string, CellFrame>();
  for (const value of list(data.frames)) {
    const frame = object(value, ['frameId','rect','anchor'], 'frame'), key = id(frame.frameId);
    if (frames.has(key)) throw new Error('프레임 ID가 중복되었습니다.');
    const rect = object(frame.rect, ['x','y','width','height'], 'rect');
    const x = integer(rect.x), y = integer(rect.y), w = integer(rect.width, 1), h = integer(rect.height, 1);
    if (x > width - w || y > height - h) throw new Error('프레임 영역이 시트 범위를 벗어났습니다.');
    const anchor = object(frame.anchor, ['x','y'], 'anchor');
    for (const key of ['x', 'y'] as const) {
      const coordinate = anchor[key];
      if (typeof coordinate !== 'number' || !Number.isFinite(coordinate) || Math.abs(coordinate) > 16777216) throw new Error('기준점 좌표가 허용 범위를 벗어났습니다.');
    }
    frames.set(key, value as CellFrame);
  }
  const clips = new Map<string, CellClip>(), pairs = new Set<string>(), actions = new Set<string>(), used = new Set<string>();
  for (const value of list(data.clips)) {
    const clip = object(value, ['clipId','action','direction','frames','loop','nextClipId'], 'clip');
    const key = id(clip.clipId), action = id(clip.action);
    if (typeof clip.direction !== 'string' || !DIRECTIONS.includes(clip.direction as Direction)) throw new Error('쿼터뷰 네 방향 중 하나가 필요합니다.');
    const pair = JSON.stringify([action, clip.direction]);
    if (clips.has(key) || pairs.has(pair)) throw new Error('클립 ID 또는 동작/방향 조합이 중복되었습니다.');
    pairs.add(pair); actions.add(action);
    let duration = 0;
    for (const value of list(clip.frames)) {
      const item = object(value, ['frameId','durationMs'], 'clip.frame'), key = id(item.frameId);
      if (!frames.has(key)) throw new Error('존재하지 않는 프레임 참조입니다.');
      used.add(key); duration += integer(item.durationMs, 1);
      if (!Number.isSafeInteger(duration)) throw new Error('클립 재생 시간 합계가 안전한 범위를 넘었습니다.');
    }
    if (typeof clip.loop !== 'boolean') throw new Error('loop에는 참/거짓이 필요합니다.');
    if (clip.nextClipId !== null) {
      id(clip.nextClipId);
      if (clip.loop) throw new Error('반복 클립에는 종료 후 클립을 지정할 수 없습니다.');
    }
    clips.set(key, value as CellClip);
  }
  if (used.size !== frames.size) throw new Error('사용하지 않는 프레임이 있습니다.');
  const selectedClipDirections = new Set([...clips.values()].map(currentClipRecord => currentClipRecord.direction));
  const singleFrontDirection = selectedClipDirections.size === 1
    && (selectedClipDirections.has(DOWN_LEFT) || selectedClipDirections.has(DOWN_RIGHT));
  if (!singleFrontDirection && selectedClipDirections.size !== DIRECTIONS.length) throw new Error('정면 대각 단일 방향 또는 네 방향 클립이 필요합니다.');
  for (const action of actions) for (const direction of selectedClipDirections)
    if (!pairs.has(JSON.stringify([action, direction]))) throw new Error('모든 동작의 방향 구성이 같아야 합니다.');
  for (const clip of clips.values()) if (clip.nextClipId !== null && clips.get(clip.nextClipId)?.direction !== clip.direction)
    throw new Error('종료 후 클립은 존재하며 같은 방향이어야 합니다.');
  if(hasMarkers){
    if(!Array.isArray(data.markers))throw new Error('프레임 마커는 목록이어야 합니다.');
    const seen=new Set<string>(), hurtClips=new Set<string>();
    for(const value of data.markers){
      const marker=object(value,['clipId','frameIndex','type'],'marker'),clipId=id(marker.clipId),clip=clips.get(clipId),index=integer(marker.frameIndex);
      if(!clip||index>=clip.frames.length)throw new Error('마커가 존재하지 않는 클립 프레임을 참조합니다.');
      if(marker.type !== HIT_MARKER&&marker.type !== HURT_START_MARKER)throw new Error('지원하지 않는 프레임 마커입니다.');
      const key=JSON.stringify([clipId,index,marker.type]);
      if(seen.has(key))throw new Error('프레임 마커가 중복되었습니다.');
      if(marker.type === HURT_START_MARKER&&hurtClips.has(clipId))throw new Error('피격 시작 마커는 클립당 하나만 허용합니다.');
      seen.add(key);if(marker.type === HURT_START_MARKER)hurtClips.add(clipId);
    }
  }
  return freeze(structuredClone(value as CellAnimationData));
}

/** 현재 클립 ID와 표시할 셀, 단발 재생 완료 여부. */
export type CellSample = { clipId: string; frame: CellFrame; completed: boolean };
type CompiledClip = Readonly<{ data: CellClip; ends: readonly number[]; duration: number }>;
/** 검증된 클립을 경과 시간으로 조회하는 셀 애니메이션. 재생 시계는 호출자가 관리한다. */
export class CellAnimation {
  /** 검증 후 동결한 애니메이션 메타데이터. */
  readonly data: CellAnimationData;
  private frames: Map<string, CellFrame>;
  private clips = new Map<string, CompiledClip>();
  private actions = new Map<string, string>();
  /** 입력 데이터를 검증하고 프레임과 클립 조회 색인을 만든다. */
  constructor(value: unknown) {
    this.data = validateCellAnimation(value);
    this.frames = new Map(this.data.frames.map(frame => [frame.frameId, frame]));
    for (const clip of this.data.clips) {
      let total = 0;
      const ends = clip.frames.map(frame => total += frame.durationMs);
      this.clips.set(clip.clipId, Object.freeze({ data: clip, ends: Object.freeze(ends), duration: total }));
      this.actions.set(JSON.stringify([clip.action, clip.direction]), clip.clipId);
    }
  }
  /** 동작과 방향에 대응하는 클립 ID를 반환한다. 미등록 조합은 예외를 낸다. */
  clip(action: string, direction: Direction): string {
    const id = this.actions.get(JSON.stringify([action, direction]));
    if (!id) throw new Error(`등록되지 않은 동작/방향입니다: ${action}/${direction}`);
    return id;
  }
  /** 0 이상인 경과 시간(ms)으로 반복·후속 클립을 따라간다. 단발 종료 시 마지막 셀을 유지하며 잘못된 시간이나 ID는 거부한다. */
  sample(clipId: string, elapsedMs: number): CellSample {
    const {clipId: current, frame, completed} = this.locate(clipId, elapsedMs);
    return {clipId: current, frame, completed};
  }
  /** 후속 클립으로 넘길 시간과 이벤트 경계 계산에 사용한다. */
  timeline(clipId: string) {
    const clip = this.clips.get(clipId);
    if (!clip) throw new Error(`등록되지 않은 클립입니다: ${clipId}`);
    return clip;
  }
  /** 연결과 반복을 처리한 현재 클립 내부의 경과 시간도 반환한다. */
  locate(clipId: string, elapsedMs: number) {
    if (!Number.isFinite(elapsedMs) || elapsedMs < 0 || elapsedMs > Number.MAX_SAFE_INTEGER) throw new Error('재생 경과 시간이 올바르지 않습니다.');
    let remaining = elapsedMs;
    const visited = new Map<string, number>();
    for (;;) {
      const clip = this.timeline(clipId);
      const previous = visited.get(clipId);
      if (previous !== undefined) {
        remaining %= previous - remaining;
        visited.clear();
      }
      visited.set(clipId, remaining);
      if (clip.data.loop) remaining %= clip.duration;
      if (remaining >= clip.duration) {
        if (clip.data.nextClipId !== null) {
          remaining -= clip.duration; clipId = clip.data.nextClipId; continue;
        }
        return { clipId, elapsedMs: clip.duration, frame: this.frames.get(clip.data.frames.at(-1)!.frameId)!, completed: true };
      }
      let low = 0, high = clip.ends.length - 1;
      while (low < high) {
        const middle = Math.floor((low + high) / 2);
        if (remaining < clip.ends[middle]) high = middle; else low = middle + 1;
      }
      return { clipId, elapsedMs: remaining, frame: this.frames.get(clip.data.frames[low].frameId)!, completed: false };
    }
  }
}
