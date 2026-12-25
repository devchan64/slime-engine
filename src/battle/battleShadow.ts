/** 전투 개체의 접지 그림자 크기와 농도를 제어하는 설정. */
export type BattleShadowSettings = {width:number;height:number;opacity:number};
/** 전투 시트에 적용하는 기본 접지 그림자 설정. */
export const DEFAULT_BATTLE_SPRITE_SHADOW:BattleShadowSettings = {width:0.48,height:0.1,opacity:0.45};

/** 출처에 기록된 시트별 전투 그림자를 검증한다. */
export function validateBattleShadowSettings(currentShadowSettings: BattleShadowSettings): BattleShadowSettings {
  if (!currentShadowSettings || Object.keys(currentShadowSettings).sort().join(',') !== 'height,opacity,width'
    || !Number.isFinite(currentShadowSettings.width) || currentShadowSettings.width < 0.05 || currentShadowSettings.width > 3
    || !Number.isFinite(currentShadowSettings.height) || currentShadowSettings.height < 0.01 || currentShadowSettings.height > 1.5
    || !Number.isFinite(currentShadowSettings.opacity) || currentShadowSettings.opacity < 0 || currentShadowSettings.opacity > 1)
    throw new Error('전투 그림자 설정이 허용 범위를 벗어났습니다.');
  return currentShadowSettings;
}
