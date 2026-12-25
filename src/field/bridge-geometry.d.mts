import type {SurfacePosition,SurfacePoint,SurfaceRecord,RenderOptions} from '../surface/field-surface.mjs';
export function resolveBridgeTextureKey(currentMaterialName:'timber'|'stone'|'farm-timber',keys?:SurfaceRecord['bridgeTextureKeys']):string;
export function buildBridgeCellGeometry(currentCellPosition:SurfacePosition,currentMapSurface:SurfaceRecord,currentRenderOptions:RenderOptions):{kind:'bridge';part:string;top:boolean;textureKey:string;depthOffset:number;depthAnchor?:SurfacePosition;structureLayer?:number;points:SurfacePoint[];uvCorners:number[]}[];

export function resolveBridgeTextureKeys(currentMaterialName:'timber'|'stone'|'farm-timber',keys?:SurfaceRecord['bridgeTextureKeys']):string[];
