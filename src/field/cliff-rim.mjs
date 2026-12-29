import {FIELD_HEIGHT_CHANGE_STYLE} from '../core/render-constants.mjs';
import {readGroundSurfaceHeight,rotateSurfacePosition,findBridgeSurface} from '../surface/field-surface.mjs';
import {FIELD_CELL_CORNERS} from './terrain.mjs';

const SHADE = {color:0x302932,width:3,alpha:.16};
const LIP = {color:0x39313a,width:1.1,alpha:.51};
const LIGHT = {color:0xfff3d9,width:1,alpha:.38};
const SAMPLES = 8;

/** 양 끝은 이웃 면과 공유한다. 셀과 방향으로 굴곡을 고정해 확대와 다시 그리기에도 같은 형태를 유지한다. */
export function buildRimStrokes(borders,cell,metrics){
 return borders.flatMap(({points,drop,side})=>{
  if(drop<=1)return [{points,style:FIELD_HEIGHT_CHANGE_STYLE}];
  const [start,end]=points;
  const phase=cell.column*2.39+cell.row*4.17+side*1.71;
  const inset=Math.min(metrics.tileHeight*.095,drop*metrics.elevationHeight*.13);
  // 투영된 꼭짓점은 시계 방향이다. 오른쪽으로 향하는 변은 아래쪽이 윗면 안쪽이다.
  const direction=Math.sign(end.x-start.x);
  const rim=[start];
  for(let index=1;index<SAMPLES;index++){
   const t=index/SAMPLES;
   const relief=.64+.23*Math.sin(phase+7*t)+.13*Math.cos(phase*3+17*t);
   rim.push({
    x:start.x+(end.x-start.x)*t,
    y:start.y+(end.y-start.y)*t+direction*inset*Math.sin(Math.PI*t)*relief,
   });
  }
  rim.push(end);
  const light=rim.slice(2,6).map(({x,y})=>({x,y:y+direction*inset*.4}));
  return [{points:rim,style:SHADE},{points:rim,style:LIP},{points:light,style:LIGHT}];
 });
}


/** 네 칸이 공유하는 격자점에서 한 칸만 높거나 낮으면 그 칸으로 모서리를 당긴다.
 * 모든 면에서 같은 변위를 사용한다. 지도 경계와 교량, 높이가 세 종류 이상인 접점은 고정한다. */
function cornerShift(vertex,surface,metrics){
 const cells=FIELD_CELL_CORNERS.map(([dx,dy])=>({column:vertex.column+dx,row:vertex.row+dy}));
 if(cells.some(({column,row})=>column<0||row<0||column>=surface.columns||row>=surface.rows))return;
 const heights=cells.map(cell=>readGroundSurfaceHeight(cell,surface));
 const high=Math.max(...heights),low=Math.min(...heights);
 if(high===low||cells.some(cell=>findBridgeSurface(cell,surface)))return;
 const isolated=heights.findIndex(height=>heights.filter(other=>other===height).length===1);
 if(isolated<0||heights.some(height=>height!==low&&height!==high))return;
 const [dx,dy]=FIELD_CELL_CORNERS[isolated];
 const direction=rotateSurfacePosition({column:dx,row:dy},metrics.rotation);
 const amount=high-low===1 ? .10 : Math.min(.22,(high-low)*.058);
 return {x:(direction.column-direction.row)*metrics.tileWidth*amount,
         y:(direction.column+direction.row)*metrics.tileHeight*amount};
}

/** 화면상 앞쪽 두 측벽은 동·남·서 꼭짓점에만 닿는다. 아래쪽에도 같은 변위를 적용해 수직선을 유지한다. */
export function cliffProjection(cell,surface,metrics,ground){
 const shifts=FIELD_CELL_CORNERS.map(([column,row])=>{
  const offset=rotateSurfacePosition({column,row},-(metrics.rotation??0));
  return cornerShift({column:cell.column+offset.column,row:cell.row+offset.row},surface,metrics);
 });
 if(!shifts.some(Boolean))return;
 function move(point,index){
  const shift=shifts[index];
  return shift?{x:point.x+shift.x,y:point.y+shift.y}:point;
 }
 function wall(point){
  const index=point.x===ground[0].x?2:point.x>ground[0].x?1:3;
  return move(point,index);
 }
 function edge(point){
  return move(point,ground.findIndex(corner=>corner.x===point.x&&corner.y===point.y));
 }
 return {move,wall,edge};
}
