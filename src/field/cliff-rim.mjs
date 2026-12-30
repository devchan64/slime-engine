import {FIELD_HEIGHT_CHANGE_STYLE} from '../core/render-constants.mjs';
import {readGroundSurfaceHeight,rotateSurfacePosition,findBridgeSurface} from '../surface/field-surface.mjs';
import {FIELD_CELL_CORNERS} from './terrain.mjs';

const SHADE = {color:0x302932,width:3,alpha:.16};
const LIP = {color:0x39313a,width:1.5,alpha:.54};
const LIGHT = {color:0xfff3d9,width:1,alpha:.38};
const STEP_LIGHT = {color:0xfff3d9,width:1,alpha:.28};
const MAX_INSET_SCALE = 2;

/** 시계 방향 윤곽의 안쪽 법선으로 밝은 선을 옮긴다. 축소 시 작은 타일 밖으로 번지지 않게 제한한다. */
export function insetRim(points,insetPixels,pixelScale){
 if(!insetPixels)return points;
 const inset=insetPixels*Math.min(pixelScale,MAX_INSET_SCALE);
 return points.map(({x,y},index)=>{
  const a=points[Math.max(0,index-1)],b=points[Math.min(points.length-1,index+1)];
  const dx=b.x-a.x,dy=b.y-a.y;
  const length=Math.hypot(dx,dy);
  if(!length)return {x,y};
  return {x:x-dy*inset/length,y:y+dx*inset/length};
 });
}

function rimLayers(points,outline,light){
 const insetPixels=(outline.width+light.width)/2;
 return [{points,style:light,insetPixels},{points,style:outline}];
}
const SAMPLES = 8;

/** 양 끝은 이웃 면과 공유한다. 셀과 방향으로 굴곡을 고정해 확대와 다시 그리기에도 같은 형태를 유지한다. */
export function buildRimStrokes(borders,cell,metrics){
 return borders.flatMap(({points,drop,side,shifts})=>{
  if(drop<=1){
   const edge=contour(points,shifts);
   if(drop<=0)return [{points:edge,style:FIELD_HEIGHT_CHANGE_STYLE}];
   return rimLayers(edge,FIELD_HEIGHT_CHANGE_STYLE,STEP_LIGHT);
  }
  const [start,end]=points;
  const phase=cell.column*2.39+cell.row*4.17+side*1.71;
  const inset=Math.min(metrics.tileHeight*.095,drop*metrics.elevationHeight*.13);
  // 투영된 꼭짓점은 시계 방향이다. 오른쪽으로 향하는 변은 아래쪽이 윗면 안쪽이다.
  const direction=Math.sign(end.x-start.x);
  const rim=[start];
  for(let index=1;index<SAMPLES;index++){
   const t=index/SAMPLES;
   const relief=.64+.23*Math.sin(phase+7*t)+.13*Math.cos(phase*3+17*t);
   const point=curvedPoint(start,end,shifts?.[0],shifts?.[1],t);
   rim.push({
    x:point.x,
    y:point.y+direction*inset*Math.sin(Math.PI*t)*relief,
   });
  }
  rim.push(end);
  // 재질의 cover는 측벽에만 적용한다. 윗면 윤곽은 모든 재질에서 같은 대비를 유지한다.
  return [{points:rim,style:SHADE},...rimLayers(rim,LIP,LIGHT)];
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
 if(surface.terrainRelief?.defaultEdge&&cells.some(cell=>isLevelMaterial(cell,surface)))return;
 const isolated=heights.findIndex(height=>heights.filter(other=>other===height).length===1);
 if(isolated<0||heights.some(height=>height!==low&&height!==high))return;
 const [dx,dy]=FIELD_CELL_CORNERS[isolated];
 const direction=rotateSurfacePosition({column:dx,row:dy},metrics.rotation);
 const radius=surface.terrainRelief?.cornerRadius;
 const amount=Number.isFinite(radius)?Math.max(0,Math.min(.125,radius)):high-low===1 ? .10 : Math.min(.22,(high-low)*.058);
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
 const wallIndex=point=>point.x===ground[0].x?2:point.x>ground[0].x?1:3;
 const edgeIndex=point=>ground.findIndex(corner=>corner.x===point.x&&corner.y===point.y);
 function wall(point){
  return move(point,wallIndex(point));
 }
 function edge(point){
  return move(point,edgeIndex(point));
 }
 const round=Number.isFinite(surface.terrainRelief?.cornerRadius)&&surface.terrainRelief.cornerRadius>0;
 return {move,wall,edge,shifts:round?shifts:undefined,
  wallShift:point=>round?shifts[wallIndex(point)]:undefined,
  edgeShift:point=>round?shifts[edgeIndex(point)]:undefined};
}

function isLevelMaterial(cell,surface){
 const source=surface.heightSource;
 if(source)return isLevelMaterial(source.position(cell),source.surface);
 const code=surface.terrainRows?.[cell.row]?.[cell.column];
 return surface.terrainRelief?.levelMaterials.includes(surface.terrainCodes?.[code]);
}

/** 회전 화면에는 재질 행이 없으므로 원본 셀에서 경계 설정을 읽는다. */
export function edgeMaterial(cell,surface){
 const source=surface.heightSource;
 if(source)return edgeMaterial(source.position(cell),source.surface);
 const material=surface.terrainCodes?.[surface.terrainRows?.[cell.row]?.[cell.column]];
 const relief=surface.terrainRelief;
 if(!material || relief?.levelMaterials.includes(material) || findBridgeSurface(cell,surface))return;
 const style=relief?.edgeMaterials?.[material] ?? relief?.defaultEdge;
 if(style && [style.cover,style.shade].every(value=>Number.isFinite(value)&&value>=0&&value<=1))return style;
}

// 투영된 두 끝점의 변위를 가운데로 갈수록 줄인다. 반대 방향의 이웃도 같은 점을 얻는다.
export function curvedPoint(a,b,start,end,t){
 const correction=u=>Math.max(0,1-2*u)**2-(1-u);
 const axis=k=>a[k]*(1-t)+b[k]*t+(start?.[k]??0)*correction(t)+(end?.[k]??0)*correction(1-t);
 return {x:axis('x'),y:axis('y')};
}

export function contour(points,shifts){
 if(!shifts?.some(Boolean))return points;
 return Array.from({length:SAMPLES+1},(_,i)=>curvedPoint(points[0],points[1],shifts[0],shifts[1],i/SAMPLES));
}

/** 1개 메시 안에서 지면은 부채꼴로, 측벽은 세로 띠로 나눈다. UV와 음영도 같은 위치에서 보간한다. */
export function curvedPanel(points,shifts,wall,uv,center){
 const vertices=[],uvs=[],weights=[];
 function append(point,i,j,t){
  vertices.push(point.x-center.x,center.y-point.y);
  const blend=values=>values[i]*(1-t)+values[j]*t;
  for(let axis=0;axis<2;axis++)uvs.push(uv[2*i+axis]*(1-t)+uv[2*j+axis]*t);
  weights.push(blend);
 }
 function edge(i,j,t){
  append(curvedPoint(points[i],points[j],shifts[i],shifts[j],t),i,j,t);
 }
 if(wall){
  for(let n=0;n<SAMPLES;n++){
   const a=n/SAMPLES,b=(n+1)/SAMPLES;
   edge(0,1,a);edge(0,1,b);edge(3,2,b);
   edge(0,1,a);edge(3,2,b);edge(3,2,a);
  }
 }else{
  for(let i=0;i<4;i++){
   const j=(i+1)%4;
   const count=shifts[i]||shifts[j]?SAMPLES:1;
   for(let n=0;n<count;n++){
    edge(i,j,n/count);edge(i,j,(n+1)/count);
    vertices.push(0,0);
    uvs.push(.5,.5);
    weights.push(values=>(values[0]+values[1]+values[2]+values[3])/4);
   }
  }
 }
 return {vertices,uvs,weights};
}
