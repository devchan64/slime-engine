export {resolveGuardDisplayPlacement,projectGuardDisplayCenter,GUARD_CENTER_FOOTPRINT_SIZE} from './guard-placement.mjs';
import type Phaser from 'phaser';
import type {SurfacePosition,SurfacePoint,SurfaceRecord,RenderOptions} from '../surface/field-surface.mjs';
export const FIELD_RENDERER_VERSION:string;
export type BuildingGradient = {shadowGradientStart:number;shadowLength:number;shadowOpacity:number};
export const BUILDING_GRADIENT_DEFAULTS:Readonly<BuildingGradient>;
export function buildBuildingShadowLayers(points:SurfacePoint[],center:SurfacePoint,settings:Partial<BuildingGradient>,tileWidth?:number,tileHeight?:number):{alpha:number;points:SurfacePoint[]}[];
export function resolveTerrainAmbientTint(currentMapSurface?:{ambientTint?:string}):number;
export function applyTerrainAmbientTint<T>(currentRenderObject:T,currentMapSurface?:{ambientTint?:string}):T;
export const FIELD_ACTOR_CONTACT_SHADOW_PROFILES:Readonly<Record<string,Readonly<{width:number;height:number;alpha:number;coreAlpha:number;coreScale:number;scale:number;opacityScale:number}>>>;
export const FIELD_ACTOR_CONTACT_SHADOW_COLOR:number;
export function resolveFieldActorContactShadow(currentShadowProfileName?:string):{color:number;outer:{width:number;height:number;alpha:number};core:{width:number;height:number;alpha:number}};
export function drawFieldActorContactShadow(currentShadowGraphics:Phaser.GameObjects.Graphics,currentScreenPosition:SurfacePoint,currentShadowProfileName?:string):{color:number;outer:{width:number;height:number;alpha:number};core:{width:number;height:number;alpha:number}};
export function resolveFieldSurfaceDepth(currentCellPosition:SurfacePosition,currentMapSurface:SurfaceRecord,currentRenderOptions?:RenderOptions):number;
export const FIELD_MESH_BOUNDARY_STYLE:Readonly<{color:number;width:number;alpha:number}>;
export const FIELD_SAFE_TOWER_PROFILE:Readonly<{anchorX:number;anchorY:number;bodyTop:number;bodyReferenceHeight:number;displayHeight:number}>;
export const FIELD_SAFE_AURA_PROFILE:Readonly<{columns:number;rows:number;frames:number;height:number;alpha:number;frameDuration:number;horizontalCrop:number;topCrop:number;bottomCrop:number}>;
export function buildFieldCellGeometry(currentCellPosition:SurfacePosition,currentMapSurface:SurfaceRecord,currentRenderOptions?:RenderOptions):{points:SurfacePoint[];top:boolean;kind:string}[];
export function buildFieldPanelVertices(currentPanelPoints:SurfacePoint[]):{center:SurfacePoint;vertices:number[]};
export function drawFieldMeshBoundary(currentGameScene:Phaser.Scene,currentPanelPoints:SurfacePoint[],currentRenderDepth:number):Phaser.GameObjects.Graphics;
export function drawFieldTexturePanel(currentGameScene:Phaser.Scene,currentPanelPoints:SurfacePoint[],currentTextureKey:string,currentRenderDepth:number,currentUvCorners?:number[]):Phaser.GameObjects.Mesh;
export function drawFieldCellObjects(currentGameScene:Phaser.Scene,currentCellPosition:SurfacePosition,currentMapSurface:SurfaceRecord,currentRenderOptions:RenderOptions & {groundDepth?:number},currentTextureKeys:{ground:string;cliff:string;tread:string;underlay?:string;blends?:(dx:number,dy:number)=>boolean;resolveGroundMaterial?:(currentCellPosition:SurfacePosition)=>string;roadConnectionMask?:number;fullTileRoad?:boolean},currentRenderDepth:number,currentShowMesh?:boolean,currentBillboardRecords?:FieldSceneryRecord[]):Phaser.GameObjects.GameObject[];
export function buildFieldBoundaryPanels(currentCellPosition:SurfacePosition,currentSafeCenter:SurfacePosition,currentSafeRadius:number,currentScreenCenter:SurfacePoint,currentRenderOptions?:RenderOptions):SurfacePoint[][];
export function resolveFieldAuraUvs(currentFrameIndex:number,currentImageWidth:number,currentImageHeight:number):number[];
export function drawFieldAuraPanel(currentGameScene:Phaser.Scene,currentPanelPoints:SurfacePoint[],currentTextureKey:string,currentRenderDepth:number):Phaser.GameObjects.Mesh;
export function drawFieldTowerObject(currentGameScene:Phaser.Scene,currentScreenPosition:SurfacePoint,currentTextureKey:string,currentRenderDepth?:number,currentTowerProperties?:{anchorX?:number;anchorY?:number;displayWidthAdjustment?:number;displayHeightAdjustment?:number}):Phaser.GameObjects.Image;
export {resolveMapRenderOptions} from '../core/render-constants.mjs';
export {FIELD_RENDER_METRICS,projectSurfaceCell,projectSurfaceVertex} from '../surface/field-surface.mjs';

export const FIELD_ELEVATION_EDGE_STYLE:Readonly<{color:number;width:number;alpha:number}>;
export function buildFieldElevationEdges(currentCellPosition:SurfacePosition,currentMapSurface:SurfaceRecord,currentRenderOptions?:RenderOptions):SurfacePoint[][];

export function drawFieldElevationOutline(currentGameScene:Phaser.Scene,currentEdgeSegments:SurfacePoint[][],currentRenderDepth:number,currentOutlineStyle?:Readonly<{color:number;width:number;alpha:number}>):Phaser.GameObjects.Graphics;

export function buildFieldRoadEdges(currentCellPosition:SurfacePosition,currentMapSurface:SurfaceRecord,currentConnectionMask:number,currentRenderOptions?:RenderOptions,currentFullTileRoad?:boolean):SurfacePoint[][];

export function buildFieldCliffEdges(currentCellPosition:SurfacePosition,currentMapSurface:SurfaceRecord,currentFacePoints:SurfacePoint[],currentRenderOptions?:RenderOptions):SurfacePoint[][];

export function buildFieldMaterialEdges(currentCellPosition:SurfacePosition,currentMapSurface:SurfaceRecord,resolveGroundMaterial:(currentCellPosition:SurfacePosition)=>string,currentRenderOptions?:RenderOptions,blends?:(dx:number,dy:number)=>boolean):SurfacePoint[][];

export function drawTownMaterialEdges(currentGameScene:Phaser.Scene,currentCellPosition:SurfacePosition,resolveGroundMaterial:(currentCellPosition:SurfacePosition)=>string,projectGroundPosition:(currentCellPosition:SurfacePosition)=>SurfacePoint,resolveGroundDepth:(currentCellPosition:SurfacePosition)=>number,currentSurfaceDepth:number):Phaser.GameObjects.Graphics[];

export const FIELD_GROUND_EDGE_STYLE:Readonly<{color:number;width:number;alpha:number}>;

export type FieldSceneryTileAnchor = 'back'|'center'|'front';
export type FieldSceneryRecord = {shadowLengthRatio?:number;shadowGradientStart?:number;shadowLength?:number;shadowOpacity?:number;shadowShape?:"circle"|"rectangle";shadowCoordinateVersion?:1|2; shadowSizeVersion?:1|2;billboardAnchorMode?:'tile-bottom-center'|'tile-intersection';shadowOffsetColumn?:number;shadowOffsetRow?:number;shadowScaleX?:number;shadowScaleY?:number;billboardPlacementAnchor?:'top'|'bottom';billboardBlocksMovement?:boolean;tileAnchor?:FieldSceneryTileAnchor;groundFootprintColumns?:number;groundFootprintRows?:number;id:string;position:{column:number;row:number}} & ({kind:'ward-tower';anchorX?:number;anchorY?:number;displayWidthAdjustment?:number;displayHeightAdjustment?:number} | {kind:'decoration';textureKey:string;displayHeight:number;anchorX:number;anchorY:number;frameSize?:null} | {kind:'billboard';textureKey:string;displayHeight:number;anchorX:number;anchorY:number;frameSize:number});
export function drawFieldSceneryObject(currentGameScene:Phaser.Scene,currentObjectRecord:FieldSceneryRecord,currentScreenPosition:SurfacePoint,currentRenderDepth:number,currentTowerTextureKey?:string,currentRenderOptions?:{billboardScale?:number;billboardShadows?:boolean;tileWidth?:number;tileHeight?:number;rotation?:number;depthOrigin?:SurfacePosition;shadowSurface?:SurfaceRecord}):Phaser.GameObjects.Image|Phaser.GameObjects.Image[];

export const FIELD_SCENERY_TILE_ANCHORS:Readonly<Record<FieldSceneryTileAnchor,Readonly<{column:number;row:number}>>>;
export function resolveFieldSceneryPlacement(currentObjectRecord:FieldSceneryRecord,currentTileCenter:SurfacePoint,currentRenderOptions?:{tileWidth:number;tileHeight:number;rotation?:number}):{position:{column:number;row:number};screen:SurfacePoint};

export function resolveBillboardGroundDepth(currentCellPosition:SurfacePosition,currentMapSurface:SurfaceRecord,currentRenderOptions:RenderOptions,currentRenderDepth:number,currentBillboardRecords?:FieldSceneryRecord[]):number;

export function resolveFieldGroundMaterial(currentCellPosition:SurfacePosition,currentGroundOverrides:readonly {position:SurfacePosition;textureKey:string}[],resolveDefaultMaterial:(currentCellPosition:SurfacePosition)=>string):string;

export const FIELD_OCCLUSION_ALPHA:number;
export function markFieldOcclusionObject<T>(currentRenderObject:T,currentPanelPoints?:SurfacePoint[]):T;
export function updateFieldActorOcclusion(currentGameScene:Phaser.Scene):void;
export function shouldFadeFieldOccluder(currentOccluderBounds:{x:number;y:number;width:number;height:number},currentOccluderDepth:number,currentActorBounds:{x:number;y:number;width:number;height:number},currentActorDepth:number):boolean;

export {findBridgeSurface,canTraverseBridgeEdge,validateBridgeSurfaces,prepareBridgeTraversalSurface} from '../surface/terrain-bridges.mjs';

export {buildLayeredTraversal,layeredPositionKey} from '../surface/layered-traversal.mjs';
export {projectLayeredPosition,pickLayeredPosition} from '../surface/layered-projection.mjs';

export function buildFieldCliffTextureLayers(currentFacePoints:SurfacePoint[],currentSourceWidth:number,currentSourceHeight:number):{points:SurfacePoint[];uvCorners:number[]}[];

export function resolveFieldSceneryDepth(currentObjectRecord:FieldSceneryRecord,currentMapSurface:SurfaceRecord,currentRenderOptions?:RenderOptions):number;

export function drawBillboardContactShadow(currentGameScene:Phaser.Scene,currentObjectRecord:FieldSceneryRecord,currentScreenPosition:SurfacePoint,currentRenderDepth:number,currentRenderOptions?:{billboardScale?:number;billboardShadows?:boolean;tileWidth?:number;tileHeight?:number;rotation?:number;depthOrigin?:SurfacePosition;shadowSurface?:SurfaceRecord}):{destroy():void}|null;

export function buildBillboardShadowPolygon(currentColumnCount:number,currentRowCount:number,currentCenterPoint:SurfacePoint,currentRenderOptions:{tileWidth:number;tileHeight:number;rotation?:number;shadowScaleX?:number;shadowScaleY?:number;shadowShape?:"circle"|"rectangle"},currentLayerScale?:number):SurfacePoint[];

export function resolveBillboardIntersectionOffset(currentObjectRecord:FieldSceneryRecord):{column:number;row:number};

export const FIELD_TILE_BOUNDARY_ALPHA:number;
export function clipBillboardShadowPolygon(currentShadowPoints:SurfacePoint[],currentGroundPoints:SurfacePoint[]):SurfacePoint[];

export type TerrainEffectRecord = {version:1|2;id:string;kind:'glow'|'moths'|'fireflies'|'fog';position?:{column:number;row:number};objectId?:string;color:string;radius:number;intensity:number;periodMs:number;height:number;seed:number;count?:number};
export function mountTerrainEffectLayer(currentSceneInstance:any,currentMapRecord:{columns:number;rows:number;effectTextureKeys?:Readonly<Record<'cap'|'area'|'moths'|'fireflies',string>>;terrainEffects?:TerrainEffectRecord[];objects?:any[]},currentProjectPosition:(currentCellPosition:{column:number;row:number})=>{x:number;y:number}):any[];
export function sampleTerrainEffectFrame(currentEffectRecord:TerrainEffectRecord,currentElapsedMilliseconds:number):{column:number;row:number;height:number;alpha:number;wing:number}[];

export function sampleEffectAnimationFrame(currentElapsedMilliseconds: number, currentSeedValue?: number): number;
export function sampleFogAnimationFrame(currentElapsedMilliseconds: number, currentSeedValue?: number): {frame: number; nextFrame: number; mix: number};
export function sampleMothAnimationFrame(currentElapsedMilliseconds: number, currentFlightPeriod?: number, currentSeedValue?: number): {frame: number; offsetX: number; offsetY: number};
export type MonsterFieldShadow = {kind:'ground'|'air';width:number;height:number};
export function resolveMonsterFieldShadow(profile:MonsterFieldShadow,displayHeight:number):ReturnType<typeof resolveFieldActorContactShadow>;

export type BillboardGradient = {shadowGradientStart:number;shadowLengthRatio:number;shadowOpacity:number};
export const BILLBOARD_GRADIENT_DEFAULTS:Readonly<BillboardGradient>;
export function buildBillboardShadowLayers(points:SurfacePoint[],center:SurfacePoint,settings:Partial<BillboardGradient>,tileHeight?:number):Array<{alpha:number;points:SurfacePoint[]}>;
