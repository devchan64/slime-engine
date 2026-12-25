export const BILLBOARD_RENDER_SCALE:number;
export const ACTOR_CONTACT_SHADOW_CONTRACT:{profile:string};
export const BUILDING_RENDER_BLOCK_HEIGHT:number;
export const HUMAN_BODY_HEIGHT:number;
export const ACTOR_CONTACT_SHADOW_ALPHA_SCALE:number;
export const ACTOR_CONTACT_SHADOW_SIZE_SCALE:number;
export const ACTOR_CONTACT_SHADOW_COLOR:number;
export const CITY_BUILDING_STYLE:{wallLight:number;wallDark:number;outlineColor:number;outlineWidth:number;selectedColor:number;selectedWidth:number;roofAlpha:number;labelFont:string;labelOffset:number;entranceRadius:number;roofColors:{guild:number;bookshop:number;inn:number;workshop:number;market:number}};
export const FIELD_ACTOR_CONTACT_SHADOW_COLOR:number;
export const FIELD_ACTOR_CONTACT_SHADOW_PROFILES:{baseline:{width:number;height:number;alpha:number;coreAlpha:number;coreScale:number;scale:number;opacityScale:number};contrast:{width:number;height:number;alpha:number;coreAlpha:number;coreScale:number;scale:number;opacityScale:number};broad:{width:number;height:number;alpha:number;coreAlpha:number;coreScale:number;scale:number;opacityScale:number}};
export const FIELD_CONNECTION_SHAPE:{inset:number;radius:number;half:number};
export const FIELD_HEIGHT_CHANGE_STYLE:typeof FIELD_ELEVATION_EDGE_STYLE;
export const FIELD_ELEVATION_EDGE_STYLE:{color:number;width:number;alpha:number};
export const FIELD_MESH_BOUNDARY_STYLE:{color:number;width:number;alpha:number};
export const FIELD_RENDER_METRICS:{tileWidth:number;tileHeight:number;elevationHeight:number;baseThickness:number};
export const FIELD_SAFE_AURA_PROFILE:{columns:number;rows:number;frames:number;height:number;alpha:number;frameDuration:number;horizontalCrop:number;topCrop:number;bottomCrop:number};
export const FIELD_SAFE_TOWER_PROFILE:{anchorX:number;anchorY:number;bodyTop:number;displayHeight:number};
export const MAP_BUFFER_WIDTH:number;
export const MAP_BUFFER_HEIGHT:number;
export const GAME_TILE_SOURCE_SIZES:number[];
export const HUMAN_REST_HEIGHT_RATIO:number;
export const MAP_BASE_THICKNESS:number;
export const MAP_DEFAULT_ZOOM:number;
export const MAP_ELEVATION_HEIGHT:number;
export const MAP_ORIGIN:{x:number;y:number};
export const MAP_TILE_HEIGHT:number;
export const MAP_TILE_WIDTH:number;
export const MAX_MONSTER_RATIO:number;
export const SLIME_RATIO:number;
export const SPRITE_DEPTH_OFFSET:number;
export const TERRAIN_DEPTH:{stride:number;base:number;surface:number;overlay:number;actor:number;annotation:number};
export const TERRAIN_STAIR_COUNT:number;
export const TOWN_TILE_HEIGHT:number;
export const TOWN_TILE_WIDTH:number;
export const WORLD_UNIT_MIGRATION:number;

export const TERRAIN_MATERIAL_BOUNDARY_ENABLED:boolean;

export const BUILDING_BOUNDARY_ENABLED:boolean;

export const BUILDING_ROOF_TEXTURE_ROTATION_RADIANS: number;

export function resolveMapRenderOptions(currentMapSurface?:{safeTown?:boolean;renderKind?:'field'|'town'|'battle'}):{tileWidth:number;tileHeight:number;elevationHeight:number;baseThickness:number;billboardScale:number};

export const FIELD_GROUND_EDGE_STYLE:Readonly<{color:number;width:number;alpha:number}>;

export const FIELD_TILE_BOUNDARY_ALPHA:number;
export const RENDER_DATA:Readonly<{ground:'sceneryGroundPosition';depth:'sceneryOriginalDepth';actorVisible:'fieldActorVisibility';selection:'actorSelectionPosition'}>;
export function resolveFieldActorContactShadow(currentShadowProfileName?:string):{color:number;outer:{width:number;height:number;alpha:number};core:{width:number;height:number;alpha:number}};
export const EFFECT_ANIMATION_FRAME_RATE:number;
export const EFFECT_ANIMATION_FRAME_DURATION:number;
