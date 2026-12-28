type Cell = {column: number; row: number};
type Choice = {id: string; label: string};

export interface CharacterStoryStep {
  sceneId: string;
  stepId: string;
  requestId?: string;
  releaseEnd?: boolean;
  action?: string;
  durationMs?: number;
  options?: readonly Choice[];
  targets?: readonly Choice[];
  findings?: Readonly<Record<string, string>>;
  region?: {position: Cell & {mapId: string}; cells?: readonly Cell[]};
}

export interface CharacterStoryConfig {
  openingSceneId: string;
  endingSceneId: string;
  endingImage?: string;
  legacyReleaseEnd?: string;
}

export function outsideStoryRegion({region}: Pick<CharacterStoryStep, 'region'>, mapId: string, position: Cell) {
  if (!region) return false;
  return mapId !== region.position.mapId || !(region.cells ?? [region.position])
    .some(cell => cell.column === position.column && cell.row === position.row);
}

const DEFAULT_DURATION_MS = 500;

/** 서버가 요청한 연출의 다음 명령만 예약한다. 화면이 바뀌면 반환된 함수로 취소한다. */
export function scheduleStoryAdvance(step: CharacterStoryStep, ready: boolean, fieldCue: boolean,
  submit: (action: string) => void) {
  const action = step.action;
  if (!ready || !action) return;
  const timer = setTimeout(() => submit(action), fieldCue ? 0 : step.durationMs ?? DEFAULT_DURATION_MS);
  return () => clearTimeout(timer);
}

/** 장면 전환은 호출자가 담당한다. 현재 단계에서 공개할 정보만 계산한다. */
export function createCharacterStory(config: CharacterStoryConfig) {
  return {
    present(step: CharacterStoryStep, playerId: string, completing: boolean, away: boolean) {
      const opening = step.sceneId === config.openingSceneId;
      const ending = step.sceneId === config.endingSceneId;
      const summary = completing && !opening;
      const final = step.releaseEnd ?? (ending || step.sceneId === config.legacyReleaseEnd);
      const findings = step.findings ?? {};
      const targets = step.targets;
      const choices = away ? [] : step.options ?? targets?.filter(item => !Object.hasOwn(findings, item.id)) ?? [];
      return {
        opening, ending, summary, final,
        endingImage: summary && final && ending ? config.endingImage : undefined,
        readingKey: JSON.stringify([playerId, step.sceneId, step.stepId, step.requestId]),
        orderedFindingIds: targets ? targets.map(item => item.id).filter(id => Object.hasOwn(findings, id))
          : Object.keys(findings),
        options: Object.fromEntries(choices.map(item => [item.id, item.label])),
        optionOrder: choices.map(item => item.id),
      };
    },
  };
}
