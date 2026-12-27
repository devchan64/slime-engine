import {BUILDING_RENDER_BLOCK_HEIGHT} from '@slime/engine/core';
export {BUILDING_RENDER_BLOCK_HEIGHT} from '@slime/engine/core';
/** 카메라와 무관한 블록 면. 지붕·벽도 이 기하를 사용한다. */
export type TerrainBlockRecord = {id:string;column:number;row:number;layer:number;offsetHeight:number;height:number;shape:'full'|'ramp';highSide?:'north'|'south'|'east'|'west';material:'wall'|'roof';walkable:boolean};
/** 블록 면을 구성하는 논리 열·행과 높이. */
export type BlockVertexPoint = {column:number;row:number;height:number};
/** 순서가 있는 블록 꼭짓점과 벽·지붕 재질 및 윗면 여부. */
export type BlockSurfaceFace = {vertices:BlockVertexPoint[];material:'wall'|'roof';top:boolean};
const RAMP_SHAPE = 'ramp';
const BLOCK_SHAPES = ['full', RAMP_SHAPE];
const RAMP_HIGH_SIDES: readonly TerrainBlockRecord['highSide'][] = ['north', 'south', 'east', 'west'];
const BLOCK_LAYER_HEIGHT = 60;
const BLOCK_CORNER_OFFSETS = [[-.5,-.5],[.5,-.5],[.5,.5],[-.5,.5]];
const BLOCK_NEIGHBOR_OFFSETS = [[0,-1],[1,0],[0,1],[-1,0]];
const BLOCK_HEIGHT_EPSILON = 0.00001;
function hasValidBlockGeometry(block: TerrainBlockRecord): boolean {
  if (!BLOCK_SHAPES.includes(block.shape)) return false;
  const dimensions = [block.column, block.row, block.layer, block.offsetHeight, block.height];
  if (!dimensions.every(Number.isInteger)) return false;
  if (block.height !== BLOCK_LAYER_HEIGHT || block.offsetHeight !== 0) return false;
  return block.shape !== RAMP_SHAPE || RAMP_HIGH_SIDES.includes(block.highSide);
}

/** 블록 내부의 상대 열·행으로 평면 또는 경사면의 높이를 구한다. */
export function resolveBlockSurfaceHeight(currentBlockRecord:TerrainBlockRecord,currentLocalColumn:number,currentLocalRow:number) {
 const currentBaseHeight=currentBlockRecord.layer*BLOCK_LAYER_HEIGHT+currentBlockRecord.offsetHeight;
 if(currentBlockRecord.shape !== RAMP_SHAPE)return currentBaseHeight+currentBlockRecord.height;
 const currentSlopeRatio={east:currentLocalColumn,west:1-currentLocalColumn,south:currentLocalRow,north:1-currentLocalRow}[currentBlockRecord.highSide!];
 return currentBaseHeight+currentBlockRecord.height*currentSlopeRatio;
}
function clipBlockSurfacePolygon(currentPolygonPoints:BlockVertexPoint[],evaluatePlaneDistance:(currentVertexPoint:BlockVertexPoint)=>number) {
 const resultingPolygonPoints:BlockVertexPoint[]=[];
 for(let currentVertexIndex=0;currentVertexIndex<currentPolygonPoints.length;currentVertexIndex++) {
  const previousVertexPoint=currentPolygonPoints[(currentVertexIndex+currentPolygonPoints.length-1)%currentPolygonPoints.length],currentVertexPoint=currentPolygonPoints[currentVertexIndex];
  const previousPlaneDistance=evaluatePlaneDistance(previousVertexPoint),currentPlaneDistance=evaluatePlaneDistance(currentVertexPoint);
  if((previousPlaneDistance>0)!==(currentPlaneDistance>0)) {
   const intersectionRatioValue=previousPlaneDistance/(previousPlaneDistance-currentPlaneDistance);
   resultingPolygonPoints.push({column:previousVertexPoint.column+(currentVertexPoint.column-previousVertexPoint.column)*intersectionRatioValue,row:previousVertexPoint.row+(currentVertexPoint.row-previousVertexPoint.row)*intersectionRatioValue,height:previousVertexPoint.height+(currentVertexPoint.height-previousVertexPoint.height)*intersectionRatioValue});
  }
  if(currentPlaneDistance>=0)resultingPolygonPoints.push(currentVertexPoint);
 }
 return resultingPolygonPoints;
}
/** 블록별 벽과 지붕 면을 만든다. 중복 ID 등 잘못된 블록 입력은 거부한다. */
export function buildBlockSurfaceFaces(currentBlockRecords:TerrainBlockRecord[]):BlockSurfaceFace[] {
 const currentCellIndex=new Map<string,TerrainBlockRecord[]>();
 const currentIdentifierSet=new Set<string>();
 for(const currentBlockRecord of currentBlockRecords) {
  if (currentIdentifierSet.has(currentBlockRecord.id) || !hasValidBlockGeometry(currentBlockRecord)) {
    throw new Error('잘못된 블록 데이터');
  }
  currentIdentifierSet.add(currentBlockRecord.id);
  const currentCellKey=`${currentBlockRecord.column},${currentBlockRecord.row}`;
  currentCellIndex.set(currentCellKey,[...(currentCellIndex.get(currentCellKey)??[]),currentBlockRecord]);
 }
 const resultingSurfaceFaces:BlockSurfaceFace[]=[];
 for(const currentBlockRecord of currentBlockRecords) {
  const currentBaseHeight=currentBlockRecord.layer*BLOCK_LAYER_HEIGHT+currentBlockRecord.offsetHeight;
  const currentTopCorners=BLOCK_CORNER_OFFSETS.map(([currentColumnOffset,currentRowOffset])=>({column:currentBlockRecord.column+currentColumnOffset,row:currentBlockRecord.row+currentRowOffset,height:resolveBlockSurfaceHeight(currentBlockRecord,currentColumnOffset+.5,currentRowOffset+.5)}));
  const currentUpperNeighbors=currentCellIndex.get(`${currentBlockRecord.column},${currentBlockRecord.row}`)!;
  const currentTopCovered=currentUpperNeighbors.some(currentNeighborBlock=>currentNeighborBlock!==currentBlockRecord&&currentTopCorners.every(currentCornerPoint=>Math.abs(currentCornerPoint.height-(currentNeighborBlock.layer*BLOCK_LAYER_HEIGHT+currentNeighborBlock.offsetHeight))<BLOCK_HEIGHT_EPSILON));
  if(!currentTopCovered)resultingSurfaceFaces.push({vertices:currentTopCorners,material:currentBlockRecord.material,top:true});
  for(let currentEdgeIndex=0;currentEdgeIndex<4;currentEdgeIndex++) {
   const currentEdgeStart=currentTopCorners[currentEdgeIndex],currentEdgeEnd=currentTopCorners[(currentEdgeIndex+1)%4];
   let currentVisiblePolygons=[[{...currentEdgeStart,height:currentBaseHeight},{...currentEdgeEnd,height:currentBaseHeight},currentEdgeEnd,currentEdgeStart]];
   const [neighborColumnOffset,neighborRowOffset]=BLOCK_NEIGHBOR_OFFSETS[currentEdgeIndex];
   for(const currentNeighborBlock of currentCellIndex.get(`${currentBlockRecord.column+neighborColumnOffset},${currentBlockRecord.row+neighborRowOffset}`)??[]) {
    const neighborBottomHeight=currentNeighborBlock.layer*BLOCK_LAYER_HEIGHT+currentNeighborBlock.offsetHeight;
    currentVisiblePolygons=currentVisiblePolygons.flatMap(currentPolygonPoints=>[
     clipBlockSurfacePolygon(currentPolygonPoints,currentVertexPoint=>neighborBottomHeight-currentVertexPoint.height),
     clipBlockSurfacePolygon(currentPolygonPoints,currentVertexPoint=>currentVertexPoint.height-resolveBlockSurfaceHeight(currentNeighborBlock,currentVertexPoint.column-currentNeighborBlock.column+.5,currentVertexPoint.row-currentNeighborBlock.row+.5)),
    ]).filter(currentPolygonPoints=>currentPolygonPoints.length>=3);
   }
   for(const currentPolygonPoints of currentVisiblePolygons) {
    const currentHeightRange=Math.max(...currentPolygonPoints.map(currentVertexPoint=>currentVertexPoint.height))-Math.min(...currentPolygonPoints.map(currentVertexPoint=>currentVertexPoint.height));
    const currentSurfaceArea=Math.abs(currentPolygonPoints.reduce((currentAreaValue,currentVertexPoint,currentVertexIndex)=>{
     const nextVertexPoint=currentPolygonPoints[(currentVertexIndex+1)%currentPolygonPoints.length];
     const currentHorizontalValue=neighborColumnOffset===0?currentVertexPoint.column:currentVertexPoint.row;
     const nextHorizontalValue=neighborColumnOffset===0?nextVertexPoint.column:nextVertexPoint.row;
     return currentAreaValue+currentHorizontalValue*nextVertexPoint.height-nextHorizontalValue*currentVertexPoint.height;
    },0));
    if(currentHeightRange>BLOCK_HEIGHT_EPSILON&&currentSurfaceArea>BLOCK_HEIGHT_EPSILON)resultingSurfaceFaces.push({vertices:currentPolygonPoints,material:currentBlockRecord.material,top:false});
   }
  }
 }
 return resultingSurfaceFaces;
}

/** 저장된 블록 단위와 화면 높이를 분리한다. 게임과 검수는 같은 40px 면을 사용한다. */
export function buildRenderedBlockFaces(currentBlockRecords:TerrainBlockRecord[]):BlockSurfaceFace[] {
 return buildBlockSurfaceFaces(currentBlockRecords).map(currentSurfaceFace=>({...currentSurfaceFace,vertices:currentSurfaceFace.vertices.map(currentVertexPoint=>({...currentVertexPoint,height:currentVertexPoint.height*BUILDING_RENDER_BLOCK_HEIGHT/BLOCK_LAYER_HEIGHT}))}));
}
