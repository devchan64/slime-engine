import {resolveMapRenderOptions,GAME_TILE_SOURCE_SIZES} from '@slime/engine/core';
export {MAP_DEFAULT_ZOOM,MAP_TILE_WIDTH,MAP_TILE_HEIGHT,GAME_TILE_SOURCE_SIZES,HUMAN_BODY_HEIGHT,MAP_ELEVATION_HEIGHT,MAP_BASE_THICKNESS,WORLD_UNIT_MIGRATION,TOWN_TILE_WIDTH,TOWN_TILE_HEIGHT} from '@slime/engine/core';
/** 게임 월드 좌표의 기준값. 원본 이미지 픽셀·논리 셀·화면 고정 UI와 구분한다. */
/** 등록된 지형 원본 해상도. 화면 타일 크기와 독립적으로 검증한다. */

// 이전 1.3 카메라 배율을 월드 단위로 이전한 비율. 줌 조작의 화면 변화량도 보존한다.

/** 맵 종류를 지형 단위로 유지하여 회전·전투 전환 시 크기가 섞이지 않게 한다. */
export function resolveMapTileSize(currentMapSurface: {safeTown?: boolean;renderKind?:'field'|'town'|'battle'}) {
  const currentRenderOptions=resolveMapRenderOptions(currentMapSurface);
  return {width:currentRenderOptions.tileWidth,height:currentRenderOptions.tileHeight};
}

/** 원본이 한 변 64·128·256·512px인 정사각형인지 검사하고 불일치 시 예외를 낸다. */
export function validateTerrainSourceDimensions(currentSourceKey: string, currentSourceWidth: number, currentSourceHeight: number) {
  if (currentSourceWidth !== currentSourceHeight || !GAME_TILE_SOURCE_SIZES.includes(currentSourceWidth)) {
    throw new Error(`타일 원본 크기 오류: ${currentSourceKey}는 64×64px, 128×128px, 256×256px 또는 512×512px여야 합니다. 실제 ${currentSourceWidth}×${currentSourceHeight}px.`);
  }
}
