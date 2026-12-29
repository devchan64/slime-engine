/** 빌보드 원본 크기를 월드 표시 크기로 변환하는 배율. */
export const BILLBOARD_RENDER_SCALE:number;
/** 개체 발밑 그림자의 공통 형상과 농도 규격. */
export const ACTOR_CONTACT_SHADOW_CONTRACT:{profile:string};
/** 건물 표시 높이 계산의 기준 블록 높이(px). */
export const BUILDING_RENDER_BLOCK_HEIGHT:number;
/** 인간형 개체의 기준 몸체 높이(px). */
export const HUMAN_BODY_HEIGHT:number;
/** 접지 그림자의 기본 불투명도에 곱하는 계수. */
export const ACTOR_CONTACT_SHADOW_ALPHA_SCALE:number;
/** 접지 그림자의 기준 크기에 곱하는 계수. */
export const ACTOR_CONTACT_SHADOW_SIZE_SCALE:number;
/** 개체 접지 그림자에 사용할 RGB 색상. */
export const ACTOR_CONTACT_SHADOW_COLOR:number;
/** 마을 건물의 표시 크기와 음영에 사용하는 공통 스타일. */
export const CITY_BUILDING_STYLE:{wallLight:number;wallDark:number;outlineColor:number;outlineWidth:number;selectedColor:number;selectedWidth:number;roofAlpha:number;labelFont:string;labelOffset:number;entranceRadius:number;roofColors:{guild:number;bookshop:number;inn:number;workshop:number;market:number}};
/** 필드 개체의 발밑 그림자 색상. */
export const FIELD_ACTOR_CONTACT_SHADOW_COLOR:number;
/** 필드 개체 종류별 외곽 및 중심 그림자 설정. */
export const FIELD_ACTOR_CONTACT_SHADOW_PROFILES:{baseline:{width:number;height:number;alpha:number;coreAlpha:number;coreScale:number;scale:number;opacityScale:number};contrast:{width:number;height:number;alpha:number;coreAlpha:number;coreScale:number;scale:number;opacityScale:number};broad:{width:number;height:number;alpha:number;coreAlpha:number;coreScale:number;scale:number;opacityScale:number}};
/** 필드 연결부를 구성하는 형상 기준. */
export const FIELD_CONNECTION_SHAPE:{inset:number;radius:number;half:number};
/** 고도 변화 지점의 표시 스타일. */
export const FIELD_HEIGHT_CHANGE_STYLE:typeof FIELD_ELEVATION_EDGE_STYLE;
/** 높이 경계를 표시할 때 적용하는 선 스타일. */
export const FIELD_ELEVATION_EDGE_STYLE:{color:number;width:number;alpha:number};
/** 필드 메시의 이음선을 그릴 때 쓰는 스타일. */
export const FIELD_MESH_BOUNDARY_STYLE:{color:number;width:number;alpha:number};
/** 필드 타일의 투영 폭과 높이, 고도 간격과 바닥 두께(px). */
export const FIELD_RENDER_METRICS:{tileWidth:number;tileHeight:number;elevationHeight:number;baseThickness:number};
/** 안전 지대 오라를 지면에 표시하는 효과 설정. */
export const FIELD_SAFE_AURA_PROFILE:{columns:number;rows:number;frames:number;height:number;alpha:number;frameDuration:number;horizontalCrop:number;topCrop:number;bottomCrop:number};
/** 안전 지대 탑의 표시 규격. */
export const FIELD_SAFE_TOWER_PROFILE:{anchorX:number;anchorY:number;bodyTop:number;displayHeight:number};
/** 맵 렌더 버퍼의 가로 크기(px). */
export const MAP_BUFFER_WIDTH:number;
/** 맵 렌더 버퍼의 세로 크기(px). */
export const MAP_BUFFER_HEIGHT:number;
/** 지형 원본으로 허용하는 정사각형 한 변의 픽셀 수 목록. */
export const GAME_TILE_SOURCE_SIZES:number[];
/** 휴식 자세의 높이를 인간형 기준 높이에 맞추는 비율. */
export const HUMAN_REST_HEIGHT_RATIO:number;
/** 지형 바닥판의 기본 두께(px). */
export const MAP_BASE_THICKNESS:number;
/** 맵을 처음 표시할 때의 확대 배율. */
export const MAP_DEFAULT_ZOOM:number;
/** 고도 한 단계에 대응하는 투영 높이(px). */
export const MAP_ELEVATION_HEIGHT:number;
/** 논리 좌표 원점을 표시할 월드 픽셀 위치. */
export const MAP_ORIGIN:{x:number;y:number};
/** 기본 마름모 타일의 세로 대각선 길이(px). */
export const MAP_TILE_HEIGHT:number;
/** 기본 마름모 타일의 가로 대각선 길이(px). */
export const MAP_TILE_WIDTH:number;
/** 몬스터 표시 크기 비율의 상한. */
export const MAX_MONSTER_RATIO:number;
/** 슬라임 표시 크기의 기준 비율. */
export const SLIME_RATIO:number;
/** 지면 깊이에 더할 스프라이트 정렬 보정값. */
export const SPRITE_DEPTH_OFFSET:number;
/** 지형 깊이의 시작값과 셀 간 간격 및 주석 표시 기준. */
export const TERRAIN_DEPTH:{stride:number;base:number;surface:number;overlay:number;actor:number;annotation:number};
/** 고도 차를 계단으로 나누는 기본 단 수. */
export const TERRAIN_STAIR_COUNT:number;
/** 마을 타일의 투영 높이(px). */
export const TOWN_TILE_HEIGHT:number;
/** 마을 타일의 투영 폭(px). */
export const TOWN_TILE_WIDTH:number;
/** 이전 월드 단위를 현재 표시 단위로 환산하는 계수. */
export const WORLD_UNIT_MIGRATION:number;

/** 서로 다른 지형 재질의 경계 표시 여부. */
export const TERRAIN_MATERIAL_BOUNDARY_ENABLED:boolean;

/** 건물 경계를 표시할지 정하는 기본값. */
export const BUILDING_BOUNDARY_ENABLED:boolean;

/** 건물 지붕 텍스처에 적용할 회전각(라디안). */
export const BUILDING_ROOF_TEXTURE_ROTATION_RADIANS: number;

/** 맵 종류와 안전 마을 여부로 타일 크기·고도·바닥 두께(px) 및 빌보드 배율을 선택한다. 미지원 맵 종류는 예외를 낸다. */
export function resolveMapRenderOptions(currentMapSurface?:{safeTown?:boolean;renderKind?:'field'|'town'|'battle'}):{tileWidth:number;tileHeight:number;elevationHeight:number;baseThickness:number;billboardScale:number};

/** 필드 바닥 가장자리의 선 표시 규격. */
export const FIELD_GROUND_EDGE_STYLE:Readonly<{color:number;width:number;alpha:number}>;

/** 타일 경계에 적용하는 불투명도(0~1). */
export const FIELD_TILE_BOUNDARY_ALPHA:number;
/** 장면 객체에 지면 위치·원래 깊이·가시성·선택 셀을 저장하는 공통 키. */
export const RENDER_DATA:Readonly<{ground:'sceneryGroundPosition';depth:'sceneryOriginalDepth';actorVisible:'fieldActorVisibility';selection:'actorSelectionPosition'}>;
/** 프로필에서 외곽과 중심 타원의 크기·불투명도를 계산한다. 등록되지 않은 이름은 거부한다. */
export function resolveFieldActorContactShadow(currentShadowProfileName?:string):{color:number;outer:{width:number;height:number;alpha:number};core:{width:number;height:number;alpha:number}};
/** 효과 애니메이션이 초당 표시하는 프레임 수. */
export const EFFECT_ANIMATION_FRAME_RATE:number;
/** 효과 애니메이션 한 프레임의 유지 시간(ms). */
export const EFFECT_ANIMATION_FRAME_DURATION:number;

/**
 * 맵을 부모 영역 안에 맞출 때 필요한 4:3 렌더 버퍼의 물리 픽셀 크기를 구한다.
 * @param width - 부모 영역의 CSS 픽셀 폭.
 * @param height - 부모 영역의 CSS 픽셀 높이.
 * @param pixelRatio - 물리 픽셀과 CSS 픽셀의 비율. 기본값은 1이다.
 * @returns 폭을 32px 단위로 올린 640×480부터 1280×960까지의 크기.
 * @throws 입력이 유한한 양수가 아니면 RangeError가 발생한다.
 */
export function resolveMapBufferSize(width:number, height:number, pixelRatio?:number):{width:number;height:number};
export * from './contact-shadow.mjs';
