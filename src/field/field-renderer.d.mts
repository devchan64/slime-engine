export {resolveGuardDisplayPlacement,projectGuardDisplayCenter,GUARD_CENTER_FOOTPRINT_SIZE} from './guard-placement.mjs';
import type Phaser from 'phaser';
import type {SurfacePosition,SurfacePoint,SurfaceRecord,RenderOptions} from '../surface/field-surface.mjs';
/** 필드 번들과 소비자가 호환성을 비교할 때 사용하는 엔진 버전. */
export const FIELD_RENDERER_VERSION:string;
/** 건물 그림자의 농도 변화 시작점과 길이 및 불투명도. */
export type BuildingGradient = {shadowGradientStart:number;shadowLength:number;shadowOpacity:number};
/** 건물별 보정이 없을 때 쓰는 그림자 그라데이션 설정. */
export const BUILDING_GRADIENT_DEFAULTS:Readonly<BuildingGradient>;
/** 지면 다각형과 중심점(px)에 그라데이션을 적용할 건물 그림자 레이어를 만든다. */
export function buildBuildingShadowLayers(points:SurfacePoint[],center:SurfacePoint,settings:Partial<BuildingGradient>,tileWidth?:number,tileHeight?:number):{alpha:number;points:SurfacePoint[]}[];
/** 환경색을 RGB 정수로 변환한다. 생략하면 흰색이며 #RRGGBB 이외의 형식은 예외를 낸다. */
export function resolveTerrainAmbientTint(currentMapSurface?:{ambientTint?:string}):number;
/** 렌더 객체에 맵 환경색을 반영한 뒤 해당 객체를 돌려준다. */
export function applyTerrainAmbientTint<T>(currentRenderObject:T,currentMapSurface?:{ambientTint?:string}):T;
/** 필드 개체별 접지 그림자의 크기와 불투명도 설정표. */
export const FIELD_ACTOR_CONTACT_SHADOW_PROFILES:Readonly<Record<string,Readonly<{width:number;height:number;alpha:number;coreAlpha:number;coreScale:number;scale:number;opacityScale:number}>>>;
/** 필드 개체의 접지 그림자에 공통으로 사용하는 색상. */
export const FIELD_ACTOR_CONTACT_SHADOW_COLOR:number;
/** 프로필에서 외곽과 중심 타원의 크기·불투명도를 계산한다. 등록되지 않은 이름은 거부한다. */
export function resolveFieldActorContactShadow(currentShadowProfileName?:string):{color:number;outer:{width:number;height:number;alpha:number};core:{width:number;height:number;alpha:number}};
/** 지정한 발 위치에 외곽과 중심 타원을 그려 접지감을 표시한다. */
export function drawFieldActorContactShadow(currentShadowGraphics:Phaser.GameObjects.Graphics,currentScreenPosition:SurfacePoint,currentShadowProfileName?:string):{color:number;outer:{width:number;height:number;alpha:number};core:{width:number;height:number;alpha:number}};
/** 셀 위치와 고도를 반영해 지형 면을 정렬할 깊이를 구한다. */
export function resolveFieldSurfaceDepth(currentCellPosition:SurfacePosition,currentMapSurface:SurfaceRecord,currentRenderOptions?:RenderOptions):number;
/** 메시 경계선 색상과 픽셀 두께, 불투명도. */
export const FIELD_MESH_BOUNDARY_STYLE:Readonly<{color:number;width:number;alpha:number}>;
/** 안전 지대 탑 이미지의 기준점과 몸체 범위. */
export const FIELD_SAFE_TOWER_PROFILE:Readonly<{anchorX:number;anchorY:number;bodyTop:number;bodyReferenceHeight:number;displayHeight:number}>;
/** 안전 지대 오라의 점유 셀 수와 프레임 규격. */
export const FIELD_SAFE_AURA_PROFILE:Readonly<{columns:number;rows:number;frames:number;height:number;alpha:number;frameDuration:number;horizontalCrop:number;topCrop:number;bottomCrop:number}>;
/** 셀의 지형과 투영 설정으로 그리기에 필요한 면과 꼭짓점을 계산한다. */
export function buildFieldCellGeometry(currentCellPosition:SurfacePosition,currentMapSurface:SurfaceRecord,currentRenderOptions?:RenderOptions):{points:SurfacePoint[];top:boolean;kind:string}[];
/** 패널의 투영 꼭짓점에서 중심과 메시용 정점 좌표를 산출한다. */
export function buildFieldPanelVertices(currentPanelPoints:SurfacePoint[]):{center:SurfacePoint;vertices:number[]};
/** 장면에 패널의 외곽을 따라 메시 경계선을 그린다. */
export function drawFieldMeshBoundary(currentGameScene:Phaser.Scene,currentPanelPoints:SurfacePoint[],currentRenderDepth:number):Phaser.GameObjects.Graphics;
/** 지정된 패널 꼭짓점과 텍스처를 사용해 장면에 지형 면을 추가한다. */
export function drawFieldTexturePanel(currentGameScene:Phaser.Scene,currentPanelPoints:SurfacePoint[],currentTextureKey:string,currentRenderDepth:number,currentUvCorners?:number[]):Phaser.GameObjects.Mesh;
/** 셀 위치와 맵 데이터를 바탕으로 해당 셀의 표시 객체를 장면에 추가한다. */
export function drawFieldCellObjects(currentGameScene:Phaser.Scene,currentCellPosition:SurfacePosition,currentMapSurface:SurfaceRecord,currentRenderOptions:RenderOptions & {groundDepth?:number},currentTextureKeys:{ground:string;cliff:string;tread:string;underlay?:string;blends?:(dx:number,dy:number)=>boolean;resolveGroundMaterial?:(currentCellPosition:SurfacePosition)=>string;roadConnectionMask?:number;fullTileRoad?:boolean},currentRenderDepth:number,currentShowMesh?:boolean,currentBillboardRecords?:FieldSceneryRecord[]):Phaser.GameObjects.GameObject[];
/** 안전 지대 중심에 대한 셀의 위치로 경계에 그릴 패널을 구성한다. */
export function buildFieldBoundaryPanels(currentCellPosition:SurfacePosition,currentSafeCenter:SurfacePosition,currentSafeRadius:number,currentScreenCenter:SurfacePoint,currentRenderOptions?:RenderOptions):SurfacePoint[][];
/** 프레임 번호와 원본 이미지 크기(px)를 오라 시트의 정규화된 UV 좌표로 변환한다. */
export function resolveFieldAuraUvs(currentFrameIndex:number,currentImageWidth:number,currentImageHeight:number):number[];
/** 투영된 패널 위에 오라 프레임을 표시한다. */
export function drawFieldAuraPanel(currentGameScene:Phaser.Scene,currentPanelPoints:SurfacePoint[],currentTextureKey:string,currentRenderDepth:number):Phaser.GameObjects.Mesh;
/** 투영 위치에 안전 지대 탑을 배치한다. */
export function drawFieldTowerObject(currentGameScene:Phaser.Scene,currentScreenPosition:SurfacePoint,currentTextureKey:string,currentRenderDepth?:number,currentTowerProperties?:{anchorX?:number;anchorY?:number;displayWidthAdjustment?:number;displayHeightAdjustment?:number}):Phaser.GameObjects.Image;
export {resolveMapRenderOptions} from '../core/render-constants.mjs';
export {FIELD_RENDER_METRICS,projectSurfaceCell,projectSurfaceVertex} from '../surface/field-surface.mjs';

/** 필드 고도 경계선의 색·두께·불투명도. */
export const FIELD_ELEVATION_EDGE_STYLE:Readonly<{color:number;width:number;alpha:number}>;
/** 셀과 이웃의 고도 차로 윤곽선을 그릴 투영 선분을 구한다. */
export function buildFieldElevationEdges(currentCellPosition:SurfacePosition,currentMapSurface:SurfaceRecord,currentRenderOptions?:RenderOptions):SurfacePoint[][];

/** 고도 경계 선분을 장면에 윤곽선으로 그린다. */
export function drawFieldElevationOutline(currentGameScene:Phaser.Scene,currentEdgeSegments:SurfacePoint[][],currentRenderDepth:number,currentOutlineStyle?:Readonly<{color:number;width:number;alpha:number}>):Phaser.GameObjects.Graphics;

/** 도로 셀과 이웃 지형 사이에서 표시할 경계 선분을 구한다. */
export function buildFieldRoadEdges(currentCellPosition:SurfacePosition,currentMapSurface:SurfaceRecord,currentConnectionMask:number,currentRenderOptions?:RenderOptions,currentFullTileRoad?:boolean):SurfacePoint[][];

/** 절벽 면의 가장자리를 표시할 선분을 계산한다. */
export function buildFieldCliffEdges(currentCellPosition:SurfacePosition,currentMapSurface:SurfaceRecord,currentFacePoints:SurfacePoint[],currentRenderOptions?:RenderOptions):SurfacePoint[][];

/** 인접 셀의 지면 재질이 바뀌는 경계 선분을 구한다. */
export function buildFieldMaterialEdges(currentCellPosition:SurfacePosition,currentMapSurface:SurfaceRecord,resolveGroundMaterial:(currentCellPosition:SurfacePosition)=>string,currentRenderOptions?:RenderOptions,blends?:(dx:number,dy:number)=>boolean):SurfacePoint[][];

/** 마을 지면의 서로 다른 재질 사이에 경계선을 그린다. */
export function drawTownMaterialEdges(currentGameScene:Phaser.Scene,currentCellPosition:SurfacePosition,resolveGroundMaterial:(currentCellPosition:SurfacePosition)=>string,projectGroundPosition:(currentCellPosition:SurfacePosition)=>SurfacePoint,resolveGroundDepth:(currentCellPosition:SurfacePosition)=>number,currentSurfaceDepth:number):Phaser.GameObjects.Graphics[];

/** 필드 지면 경계에 사용할 공통 선 스타일. */
export const FIELD_GROUND_EDGE_STYLE:Readonly<{color:number;width:number;alpha:number}>;

/** 장식의 접지점을 타일 내부에서 지정하는 기준 위치 이름. */
export type FieldSceneryTileAnchor = 'back'|'center'|'front';
/** 장식물의 종류와 위치, 점유 범위 및 표시 보정 정보를 묶은 레코드. */
export type FieldSceneryRecord = {columnJoins?:{start?:number;end?:number};alignToColumn?:boolean;shadowLengthRatio?:number;shadowGradientStart?:number;shadowLength?:number;shadowOpacity?:number;shadowShape?:"circle"|"rectangle";shadowCoordinateVersion?:1|2; shadowSizeVersion?:1|2;billboardAnchorMode?:'tile-bottom-center'|'tile-intersection';shadowOffsetColumn?:number;shadowOffsetRow?:number;shadowScaleX?:number;shadowScaleY?:number;billboardPlacementAnchor?:'top'|'bottom';billboardBlocksMovement?:boolean;tileAnchor?:FieldSceneryTileAnchor;groundFootprintColumns?:number;groundFootprintRows?:number;id:string;position:{column:number;row:number}} & ({kind:'ward-tower';anchorX?:number;anchorY?:number;displayWidthAdjustment?:number;displayHeightAdjustment?:number} | {kind:'decoration';textureKey:string;displayHeight:number;anchorX:number;anchorY:number;frameSize?:null} | {kind:'billboard';textureKey:string;displayHeight:number;anchorX:number;anchorY:number;frameSize:number});
/** 장식물 정보를 투영해 장면에 표시 객체를 배치한다. */
export function drawFieldSceneryObject(currentGameScene:Phaser.Scene,currentObjectRecord:FieldSceneryRecord,currentScreenPosition:SurfacePoint,currentRenderDepth:number,currentTowerTextureKey?:string,currentRenderOptions?:{billboardScale?:number;billboardShadows?:boolean;tileWidth?:number;tileHeight?:number;rotation?:number;depthOrigin?:SurfacePosition;shadowSurface?:SurfaceRecord}):Phaser.GameObjects.Image|Phaser.GameObjects.Image[];

/** 타일 기준 위치 이름에 대응하는 열·행 변위 표. */
export const FIELD_SCENERY_TILE_ANCHORS:Readonly<Record<FieldSceneryTileAnchor,Readonly<{column:number;row:number}>>>;
/** 장식의 기준점과 타일 중심을 조합해 표시 위치를 구한다. 미지원 기준점은 거부한다. */
export function resolveFieldSceneryPlacement(currentObjectRecord:FieldSceneryRecord,currentTileCenter:SurfacePoint,currentRenderOptions?:{tileWidth:number;tileHeight:number;rotation?:number}):{position:{column:number;row:number};screen:SurfacePoint};

/** 빌보드가 닿는 셀의 고도를 고려해 바닥 정렬 깊이를 선택한다. */
export function resolveBillboardGroundDepth(currentCellPosition:SurfacePosition,currentMapSurface:SurfaceRecord,currentRenderOptions:RenderOptions,currentRenderDepth:number,currentBillboardRecords?:FieldSceneryRecord[]):number;

/** 셀의 지면 덮어쓰기와 지형 정보로 표시할 재질을 선택한다. */
export function resolveFieldGroundMaterial(currentCellPosition:SurfacePosition,currentGroundOverrides:readonly {position:SurfacePosition;textureKey:string}[],resolveDefaultMaterial:(currentCellPosition:SurfacePosition)=>string):string;

/** 개체를 가리는 전경 객체에 적용할 불투명도(0~1). */
export const FIELD_OCCLUSION_ALPHA:number;
/** 렌더 객체에 가림 검사에 쓸 정보를 기록하고 같은 객체를 반환한다. */
export function markFieldOcclusionObject<T>(currentRenderObject:T,currentPanelPoints?:SurfacePoint[]):T;
/** 장면의 개체와 전경 겹침을 다시 검사해 가림 객체의 불투명도를 갱신한다. */
export function updateFieldActorOcclusion(currentGameScene:Phaser.Scene,options?:{limitStackedAlpha?:boolean;onActorOccluded?:(occluder:Phaser.GameObjects.GameObject,actor:Phaser.GameObjects.GameObject)=>void}):void;
/** 가림 객체의 깊이가 더 크고 두 경계 사각형의 내부가 겹칠 때만 true다. */
export function shouldFadeFieldOccluder(currentOccluderBounds:{x:number;y:number;width:number;height:number},currentOccluderDepth:number,currentActorBounds:{x:number;y:number;width:number;height:number},currentActorDepth:number):boolean;

export {findBridgeSurface,canTraverseBridgeEdge,validateBridgeSurfaces,prepareBridgeTraversalSurface} from '../surface/terrain-bridges.mjs';

export {buildLayeredTraversal,layeredPositionKey} from '../surface/layered-traversal.mjs';
export {projectLayeredPosition,pickLayeredPosition} from '../surface/layered-projection.mjs';

/** 절벽 면의 투영점과 원본 픽셀 크기로 면을 덮을 텍스처 레이어를 계산한다. */
export function buildFieldCliffTextureLayers(currentFacePoints:SurfacePoint[],currentSourceWidth:number,currentSourceHeight:number):{points:SurfacePoint[];uvCorners:number[]}[];

/** 장식의 접지 위치와 주변 지형에 맞춰 다른 객체와의 표시 순서를 결정한다. */
export function resolveFieldSceneryDepth(currentObjectRecord:FieldSceneryRecord,currentMapSurface:SurfaceRecord,currentRenderOptions?:RenderOptions):number;

/** 빌보드가 닿는 지면에 접지 그림자를 그린다. */
export function drawBillboardContactShadow(currentGameScene:Phaser.Scene,currentObjectRecord:FieldSceneryRecord,currentScreenPosition:SurfacePoint,currentRenderDepth:number,currentRenderOptions?:{billboardScale?:number;billboardShadows?:boolean;tileWidth?:number;tileHeight?:number;rotation?:number;depthOrigin?:SurfacePosition;shadowSurface?:SurfaceRecord}):{
  /** 생성한 그림자를 장면에서 해제한다. */
  destroy():void
}|null;

/** 점유 열·행 수와 투영 중심으로 빌보드 그림자 다각형을 구성한다. */
export function buildBillboardShadowPolygon(currentColumnCount:number,currentRowCount:number,currentCenterPoint:SurfacePoint,currentRenderOptions:{columnJoins?:{start?:number;end?:number};tileWidth:number;tileHeight:number;rotation?:number;shadowScaleX?:number;shadowScaleY?:number;shadowShape?:"circle"|"rectangle"},currentLayerScale?:number):SurfacePoint[];

/** 점유 크기에 따라 빌보드 기준 교차점까지의 열·행 변위를 반환한다. */
export function resolveBillboardIntersectionOffset(currentObjectRecord:FieldSceneryRecord):{column:number;row:number};

/** 타일 사이 구분선의 불투명도(0~1). */
export const FIELD_TILE_BOUNDARY_ALPHA:number;
/** 그림자 다각형을 지면 다각형 내부로 잘라 남은 꼭짓점을 반환한다. */
export function clipBillboardShadowPolygon(currentShadowPoints:SurfacePoint[],currentGroundPoints:SurfacePoint[]):SurfacePoint[];

/** 지형에 배치할 효과의 버전·종류와 위치 및 재생 매개변수. */
export type TerrainEffectRecord = {version:1|2;id:string;kind:'glow'|'moths'|'fireflies'|'fog';position?:{column:number;row:number};objectId?:string;color:string;radius:number;intensity:number;periodMs:number;height:number;seed:number;count?:number};
/** 맵 효과를 장면에 추가하고 생성한 그래픽을 반환한다. 연결 대상이 없거나 좌표가 맵 밖이면 예외를 낸다. */
export function mountTerrainEffectLayer(currentSceneInstance:any,currentMapRecord:{columns:number;rows:number;effectTextureKeys?:Readonly<Record<'cap'|'area'|'moths'|'fireflies',string>>;terrainEffects?:TerrainEffectRecord[];objects?:any[]},currentProjectPosition:(currentCellPosition:{column:number;row:number})=>{x:number;y:number}):any[];
/** 경과 시간(ms)에 따라 발광 또는 나방의 상대 위치를 구한다. 이 함수에서 다른 종류는 예외를 낸다. */
export function sampleTerrainEffectFrame(currentEffectRecord:TerrainEffectRecord,currentElapsedMilliseconds:number):{column:number;row:number;height:number;alpha:number;wing:number}[];

/** 경과 시간(ms)과 시드로 반복 효과의 0부터 시작하는 프레임 번호를 구한다. */
export function sampleEffectAnimationFrame(currentElapsedMilliseconds: number, currentSeedValue?: number): number;
/** 경과 시간(ms)과 시드로 안개의 현재·다음 프레임과 혼합 비율을 구한다. */
export function sampleFogAnimationFrame(currentElapsedMilliseconds: number, currentSeedValue?: number): {frame: number; nextFrame: number; mix: number};
/** 경과 시간(ms)과 비행 주기, 시드를 반영해 나방의 표시 상태를 구한다. */
export function sampleMothAnimationFrame(currentElapsedMilliseconds: number, currentFlightPeriod?: number, currentSeedValue?: number): {frame: number; offsetX: number; offsetY: number};
/** 지상·공중 유형과 몸체 높이 대비 그림자 폭(0.05~3) 및 높이(폭의 절반). */
export type MonsterFieldShadow = {kind:'ground'|'air';width:number;height:number};
/** 몬스터의 지상·공중 유형과 표시 높이(px)에 맞는 접지 그림자를 구한다. 표시 높이가 유한한 양수가 아니거나 비율이 잘못되면 예외를 낸다. */
export function resolveMonsterFieldShadow(profile:MonsterFieldShadow,displayHeight:number):ReturnType<typeof resolveFieldActorContactShadow>;

/** 빌보드 그림자의 그라데이션 시작점과 상대 길이 및 불투명도. */
export type BillboardGradient = {shadowGradientStart:number;shadowLengthRatio:number;shadowOpacity:number};
/** 개별 보정이 없는 빌보드에 적용하는 그림자 그라데이션. */
export const BILLBOARD_GRADIENT_DEFAULTS:Readonly<BillboardGradient>;
/** 바닥 다각형과 중심점(px)을 기준으로 농도가 변하는 빌보드 그림자 레이어를 만든다. */
export function buildBillboardShadowLayers(points:SurfacePoint[],center:SurfacePoint,settings:Partial<BillboardGradient>,tileHeight?:number):Array<{alpha:number;points:SurfacePoint[]}>;
/** 전투판의 타일 중심과 깊이에 고정 격자를 배치한다. 반환 객체는 셀을 폐기할 때 함께 제거한다. */
export function drawBattleGridTile(scene:Phaser.Scene,center:SurfacePoint,dimensions:{width:number;height:number},color:number,depth:number):Phaser.GameObjects.Image|Phaser.GameObjects.Graphics;

export function drawMonsterFieldShadow(graphics:Parameters<typeof import('../core/contact-shadow.mjs').drawFieldContactGradient>[0],point:SurfacePoint,profile:MonsterFieldShadow,displayHeight:number):ReturnType<typeof resolveMonsterFieldShadow>;
export function resolveAirShadowSettings(profile?:MonsterFieldShadow):{width:number;height:number;opacity:number}|null;

/** 화면 좌표의 볼록 그림자 조각을 동일 고도 지면에만 표시한다. */
export function drawTerrainShadowLayers(scene: Phaser.Scene, position: SurfacePosition, tileCenter: SurfacePoint,
 layers: Array<{points:SurfacePoint[];alpha:number}>, depth:number,
 options:Partial<RenderOptions> & {shadowSurface:SurfaceRecord;billboardShadows?:boolean}): {destroy():void}|null;
