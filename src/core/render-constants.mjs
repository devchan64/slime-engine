/** 렌더링 조정값의 단일 원본. 게임·검수 배포본은 이 모듈에서만 값을 가져온다. */
export const MAP_BUFFER_WIDTH = 1280;
export const MAP_BUFFER_HEIGHT = 960;
export const ACTOR_CONTACT_SHADOW_COLOR = 0x242424;
export const ACTOR_CONTACT_SHADOW_ALPHA_SCALE = 1.2;
export const ACTOR_CONTACT_SHADOW_SIZE_SCALE = 2;
export const MAP_DEFAULT_ZOOM = 1;
// 원장 표시 크기는 보존하고 모든 맵에 동일한 픽셀 변환을 적용한다.
export const BILLBOARD_RENDER_SCALE = 0.5;
export const MAP_TILE_WIDTH = 80;
export const MAP_TILE_HEIGHT = 40;
export const GAME_TILE_SOURCE_SIZES = Object.freeze([64, 128, 256, 512]);
export const HUMAN_BODY_HEIGHT = 80;
export const MAP_ELEVATION_HEIGHT = 10;
export const MAP_BASE_THICKNESS = 8;
export const WORLD_UNIT_MIGRATION = 1.3;
export const TOWN_TILE_WIDTH = 80;
export const TOWN_TILE_HEIGHT = 40;
export const FIELD_TILE_BOUNDARY_ALPHA = 0.7;
export const FIELD_HEIGHT_CHANGE_STYLE = Object.freeze({color:0x342918,width:1.25,alpha:0.42});
export const FIELD_ELEVATION_EDGE_STYLE = Object.freeze({color:0x303030,width:1,alpha:0.25});
// 바닥 재질 경계는 높이·측벽 경계와 별도로 관리한다.
export const FIELD_GROUND_EDGE_STYLE = Object.freeze({color:0x5a5a5a,width:1,alpha:0.22});
export const FIELD_MESH_BOUNDARY_STYLE = Object.freeze({color:0xdce5ef,width:0.5,alpha:FIELD_TILE_BOUNDARY_ALPHA});
export const FIELD_ACTOR_CONTACT_SHADOW_PROFILES = Object.freeze({
 baseline:Object.freeze({width:0.4,height:0.32,alpha:0.3,coreAlpha:0.24,coreScale:0.65,scale:0.65,opacityScale:1.5}),
 contrast:Object.freeze({width:0.4,height:0.32,alpha:0.36,coreAlpha:0.3,coreScale:0.65,scale:0.65,opacityScale:1.5}),
 broad:Object.freeze({width:0.44,height:0.34,alpha:0.32,coreAlpha:0.26,coreScale:0.65,scale:0.65,opacityScale:1.5}),
});
export const FIELD_ACTOR_CONTACT_SHADOW_COLOR = 0x18392e;
// 받침부 지면 면적의 중심(원본 Y 약 180~240)을 타일 중심에 맞춘다. 크기 기준은 앵커와 분리한다.
export const FIELD_SAFE_TOWER_PROFILE = Object.freeze({anchorX:128,anchorY:210,bodyTop:16.5,bodyReferenceHeight:207,displayHeight:112});
export const EFFECT_ANIMATION_FRAME_RATE = 6;
export const EFFECT_ANIMATION_FRAME_DURATION = 1000 / EFFECT_ANIMATION_FRAME_RATE;
export const FIELD_SAFE_AURA_PROFILE = Object.freeze({columns:4,rows:2,frames:8,height:7.5,alpha:0.7,frameDuration:EFFECT_ANIMATION_FRAME_DURATION,horizontalCrop:0.02,topCrop:0.25,bottomCrop:0.1});
export const FIELD_CONNECTION_SHAPE = Object.freeze({inset:.08,radius:.2,half:.5});
export const TERRAIN_STAIR_COUNT = 3;
export const MAP_ORIGIN = { x: 520, y: 40 };
export const TERRAIN_DEPTH = { stride: 100, base: 100, surface: 1, overlay: 10, actor: 20, annotation: 10000 };
export const BUILDING_RENDER_BLOCK_HEIGHT = 40;
export const CITY_BUILDING_STYLE = {
  wallLight:0xc8b68d, wallDark:0x8f8067,
  outlineColor:0x453d35, outlineWidth:2, selectedColor:0xffdd78, selectedWidth:4,
  roofAlpha:0.9, labelFont:'17px', labelOffset:12, entranceRadius:7,
  roofColors:{guild:0x467c75,bookshop:0x755c84,inn:0xa56f54,workshop:0x626f7a,market:0xd4ad63},
};
export const HUMAN_REST_HEIGHT_RATIO = 1;
export const SLIME_RATIO = 0.5;
export const MAX_MONSTER_RATIO = 2;
export const ACTOR_CONTACT_SHADOW_CONTRACT = Object.freeze({profile:'contrast'});
export const SPRITE_DEPTH_OFFSET = 0.01;
export const FIELD_RENDER_METRICS = Object.freeze({tileWidth:MAP_TILE_WIDTH,tileHeight:MAP_TILE_HEIGHT,elevationHeight:MAP_ELEVATION_HEIGHT,baseThickness:MAP_BASE_THICKNESS});

// 모든 맵은 동일한 80×40 타일과 공용 에셋 크기를 사용한다.
export function resolveMapRenderOptions(currentMapSurface={}){
 const currentMapKind=currentMapSurface.renderKind??(currentMapSurface.safeTown===true?'town':currentMapSurface.safeTown===false?'field':'battle');
 if(!['field','town','battle'].includes(currentMapKind))throw Error('지원하지 않는 맵 렌더 종류: '+currentMapKind);
 return {...FIELD_RENDER_METRICS,billboardScale:BILLBOARD_RENDER_SCALE};
}

/** 바닥 재질 영역 경계는 게임·검수에서 기본 표시한다. */
export const TERRAIN_MATERIAL_BOUNDARY_ENABLED = true;

export const BUILDING_BOUNDARY_ENABLED = true;

// 지붕 무늬는 면의 UV 좌표에서 반시계 방향으로 회전한다.
export const BUILDING_ROOF_TEXTURE_ROTATION_RADIANS = -Math.PI / 2;

/** 캐릭터·몬스터 공통 그림자를 그리며 검수 화면도 게임과 동일한 계약을 사용한다. */
export function resolveFieldActorContactShadow(currentShadowProfileName='contrast'){
 const currentShadowProfile=FIELD_ACTOR_CONTACT_SHADOW_PROFILES[currentShadowProfileName];
 if(!currentShadowProfile)throw Error('지원하지 않는 접지 그림자 프로필: '+currentShadowProfileName);
 const currentShadowWidth=FIELD_RENDER_METRICS.tileWidth*currentShadowProfile.width*currentShadowProfile.scale;
 const currentShadowHeight=FIELD_RENDER_METRICS.tileHeight*currentShadowProfile.height*currentShadowProfile.scale;
 return {color:FIELD_ACTOR_CONTACT_SHADOW_COLOR,outer:{width:currentShadowWidth,height:currentShadowHeight,alpha:currentShadowProfile.alpha*currentShadowProfile.opacityScale},core:{width:currentShadowWidth*currentShadowProfile.coreScale,height:currentShadowHeight*currentShadowProfile.coreScale,alpha:currentShadowProfile.coreAlpha*currentShadowProfile.opacityScale}};
}
export const RENDER_DATA = Object.freeze({ground:'sceneryGroundPosition',depth:'sceneryOriginalDepth',actorVisible:'fieldActorVisibility',selection:'actorSelectionPosition'});

const BUFFER_WIDTH_STEP = 32;
const MIN_BUFFER_WIDTH = MAP_BUFFER_WIDTH / 2;

/** FIT으로 표시할 물리 픽셀을 덮는 최소 단계로 올려 작은 크기 변화마다 버퍼를 재할당하지 않는다. */
export function resolveMapBufferSize(width, height, pixelRatio = 1) {
  if (![width, height, pixelRatio].every(value => Number.isFinite(value) && value > 0)) {
    throw new RangeError('맵 표시 크기와 픽셀 비율은 유한한 양수여야 합니다.');
  }
  const aspect = MAP_BUFFER_WIDTH / MAP_BUFFER_HEIGHT;
  const displayWidth = Math.min(width, height * aspect);
  const roundedWidth = Math.ceil(displayWidth * pixelRatio / BUFFER_WIDTH_STEP) * BUFFER_WIDTH_STEP;
  const bufferWidth = Math.max(MIN_BUFFER_WIDTH, Math.min(MAP_BUFFER_WIDTH, roundedWidth));
  return {width:bufferWidth, height:bufferWidth / aspect};
}
export * from './contact-shadow.mjs';
