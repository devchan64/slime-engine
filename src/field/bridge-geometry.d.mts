import type {SurfacePosition,SurfacePoint,SurfaceRecord,RenderOptions} from '../surface/field-surface.mjs';
/** 교량 재질에 대응하는 텍스처 키를 반환한다. 미지원 재질은 예외를 낸다. */
export function resolveBridgeTextureKey(currentMaterialName:'timber'|'stone'|'farm-timber',keys?:SurfaceRecord['bridgeTextureKeys']):string;
/** 해당 셀의 교량을 투영한 면 목록을 만든다. 교량이 없으면 빈 배열이며 미지원 재질은 거부한다. */
export function buildBridgeCellGeometry(currentCellPosition:SurfacePosition,currentMapSurface:SurfaceRecord,currentRenderOptions:RenderOptions):{kind:'bridge';part:string;top:boolean;textureKey:string;depthOffset:number;depthAnchor?:SurfacePosition;structureLayer?:number;points:SurfacePoint[];uvCorners:number[]}[];

/** 재질별로 교량을 표시하는 데 필요한 텍스처 키를 배열로 반환한다. */
export function resolveBridgeTextureKeys(currentMaterialName:'timber'|'stone'|'farm-timber',keys?:SurfaceRecord['bridgeTextureKeys']):string[];
