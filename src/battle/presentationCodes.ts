/** 타격 결과는 시트의 타격 시점 마커와 별개로 전달된다. */
export const BATTLE_OUTCOME = {
  hit: 'hit',
  guarded: 'guarded',
  miss: 'miss',
  immune: 'immune',
  healing: 'healing',
} as const;

export const BATTLE_SIDE = { ally: 'ally', enemy: 'enemy' } as const;
