import type {LayeredPosition,LayeredTraversal} from './layered-traversal.mjs';
/** 다층 지형의 화면 투영에 쓰는 타일 대각선 길이·단차·원점(px). */
export type LayeredRenderOptions={tileWidth:number;tileHeight:number;elevationHeight:number;originX?:number;originY?:number;rotation?:number};
/** 통행 그래프에서 지정한 보행면의 고도를 조회해 화면 픽셀로 변환한다. 해당 면이 없으면 실패한다. */
export function projectLayeredPosition(currentCellPosition:LayeredPosition,currentTraversalGraph:LayeredTraversal,currentRenderOptions:LayeredRenderOptions):{x:number;y:number};
/** 지정 보행면에서 화면 점을 포함하는 마름모 셀을 찾는다. 빈 공간은 null이며 보행면 ID가 비었거나 해당 면이 없으면 예외를 낸다. */
export function pickLayeredPosition(currentScreenPoint:{x:number;y:number},currentSurfaceIdentifier:string,currentTraversalGraph:LayeredTraversal,currentRenderOptions:LayeredRenderOptions):Readonly<LayeredPosition>|null;
