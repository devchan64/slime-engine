import test from 'node:test';
import assert from 'node:assert/strict';
import {FIELD_RENDER_METRICS as metrics,FIELD_HEIGHT_CHANGE_STYLE} from '../src/core/render-constants.mjs';
import {buildElevationBorders,buildFieldElevationEdges} from '../src/field/terrain.mjs';
import {buildRimStrokes,insetRim} from '../src/field/cliff-rim.mjs';

test('회전해도 높은 절벽만 윗면 안쪽으로 굽고 판정용 끝점은 유지된다',()=>{
 const cell={column:1,row:1};
 const surface={columns:3,rows:3,elevations:[[0,4,0],[5,5,0],[0,6,0]]};
 for(let rotation=0;rotation<4;rotation++){
  const options={...metrics,rotation};
  const borders=buildElevationBorders(cell,surface,options);
  assert.deepEqual(borders.map(b=>b.drop),[5,1]);
  const strokes=buildRimStrokes(borders,cell,options);
  assert.deepEqual(strokes,buildRimStrokes(borders,cell,options));
  const [wall,step]=buildFieldElevationEdges(cell,surface,options);
  assert.deepEqual(strokes.at(-1),{points:step,style:FIELD_HEIGHT_CHANGE_STYLE});
  const rim=strokes[0].points;
  assert.deepEqual([rim[0],rim.at(-1)],wall);
  const [a,b]=wall;
  for(const point of rim.slice(1,-1)){
   const t=(point.x-a.x)/(b.x-a.x);
   const inset=(point.y-a.y-t*(b.y-a.y))*Math.sign(b.x-a.x);
   assert.ok(inset>0&&inset<=metrics.tileHeight*.095);
  }
 }
});

import {cliffProjection} from '../src/field/cliff-rim.mjs';
import {buildFieldCellGeometry} from '../src/field/terrain.mjs';

for(const drop of [1,7])test(`${drop}단 모서리를 공유하는 네 윗면과 양쪽 측벽의 투영이 일치한다`,()=>{
 const surface={columns:3,rows:3,elevations:[[0,0,0],[0,drop,0],[0,0,0]]};
 for(let rotation=0;rotation<4;rotation++){
  const options={...metrics,rotation};
  const cell={column:1,row:1};
  const faces=buildFieldCellGeometry(cell,surface,options);
  const top=faces.at(-1).points;
  const transform=cliffProjection(cell,surface,options,top);
  const moved=top.map(transform.move);
  assert.notDeepEqual(moved,top);
  for(const column of [0,1,2])for(const row of [0,1,2]){
   if(column===1&&row===1)continue;
   const neighbor={column,row};
   const ground=buildFieldCellGeometry(neighbor,surface,options).at(-1).points;
   const near=cliffProjection(neighbor,surface,options,ground);
   const touching=ground.map(near.move).filter(p=>moved.some(q=>p.x===q.x&&Math.abs(p.y-q.y-drop*metrics.elevationHeight)<1e-8));
   assert.equal(touching.length,column===1||row===1?2:1);
  }
  for(const face of faces.slice(0,-1)){
   const wall=face.points.map(transform.wall);
   for(let i=0;i<2;i++){
    assert.ok(moved.some(p=>p.x===wall[i].x&&p.y===wall[i].y));
    assert.equal(wall[i].x,wall[3-i].x);
    assert.equal(wall[3-i].y-wall[i].y,drop*metrics.elevationHeight);
   }
  }
  for(const {points} of buildElevationBorders(cell,surface,options)){
   for(const p of points.map(transform.edge))assert.ok(moved.some(q=>p.x===q.x&&p.y===q.y));
  }
 }
});
test('한 단 턱의 직선 구간과 교량 상판은 원래 격자에 고정한다',()=>{
 const surface={columns:3,rows:3,elevations:[[0,1,1],[0,1,1],[0,1,1]]};
 assert.equal(cliffProjection({column:1,row:1},surface,metrics,[]),undefined);
 surface.elevations=[[0,0,0],[0,1,0],[0,0,0]];
 surface.bridges=[{id:'crossing',material:'stone',start:{row:1,column:0},end:{row:1,column:2},elevation:2}];
 assert.equal(cliffProjection({column:1,row:1},surface,metrics,[]),undefined);
});

test('통행 가능한 한 단 턱은 높은 절벽보다 옅게 표시하고 평지에는 선을 추가하지 않는다',()=>{
 const cell={column:1,row:1};
 const surface={columns:3,rows:3,elevations:[[2,2,2],[2,2,1],[2,0,2]]};
 const borders=buildElevationBorders(cell,surface,metrics);
 assert.deepEqual(borders.map(border=>border.drop),[1,2]);
 const [,step]=buildRimStrokes([borders[0]],cell,metrics);
 const cliff=buildRimStrokes([borders[1]],cell,metrics);
 assert.equal(step.style.width,1.25);
 assert.equal(step.style.alpha,.42);
 assert.ok(cliff.some(stroke=>stroke.style.alpha>step.style.alpha));
});

import {buildContinuousCliffLayers} from '../src/field/terrain.mjs';
import {rotateSurfacePosition} from '../src/surface/field-surface.mjs';

test('회전 후 인접한 세 벽이 한 장을 나눠 쓰고 모서리 이동에도 세로 배율을 유지한다',()=>{
 for(let rotation=0;rotation<4;rotation++){
  for(const side of [1,-1]){
   for(const index of [-3,-2,-1]){
    const cell=rotateSurfacePosition({column:side===1?index:0,row:side===1?0:-index},-rotation);
    const x=40+index;
    const points=[{x:0,y:0},{x,y:side*20},{x,y:side*20+150},{x:0,y:150}];
    const [top,end]=buildContinuousCliffLayers(points,{width:128,height:128},cell,{tileWidth:80,rotation});
    const u=(index+3)/3,v=(index+4)/3;
    assert.deepEqual(top.uvCorners,[u,0,v,0,v,1,u,1]);
    assert.deepEqual(end.uvCorners,[u,0,v,0,v,.25,u,.25]);
    assert.deepEqual(top.points.slice(2).reverse(),end.points.slice(0,2));
    assert.deepEqual(end.points.slice(2),points.slice(2));
   }
  }
 }
});

import {contour,edgeMaterial} from '../src/field/cliff-rim.mjs';

test('곡선 지면과 측벽은 네 시점에서 이웃의 역방향 경계와 맞물린다',()=>{
 const cell={column:1,row:1};
 const surface={columns:3,rows:3,elevations:[[0,0,0],[0,3,0],[0,0,0]],terrainRelief:{cornerRadius:.115}};
 for(let rotation=0;rotation<4;rotation++){
  const options={...metrics,rotation};
  const faces=buildFieldCellGeometry(cell,surface,options);
  const ground=faces.at(-1).points;
  const projection=cliffProjection(cell,surface,options,ground);
  for(const {points} of faces.slice(0,-1)){
   const edge=points.slice(0,2);
   const wall=contour(edge.map(projection.wall),edge.map(projection.wallShift));
   const top=contour(edge.map(projection.edge),edge.map(projection.edgeShift));
   assert.deepEqual(wall,top);
   assert.ok(top.length>2);
   const below=points.slice(2).reverse();
   const base=contour(below.map(projection.wall),below.map(projection.wallShift));
   for(let i=0;i<top.length;i++){
    assert.equal(top[i].x,base[i].x);
    assert.ok(Math.abs(top[i].y+3*metrics.elevationHeight-base[i].y)<1e-6);
   }
  }
 }
});

test('회전 원본에서 경계 재질을 찾고 물은 덮지 않는다',()=>{
 const grass={cover:.6,shade:.24};
 const surface={terrainRows:['gw'],terrainCodes:{g:'grass',w:'water'},
  terrainRelief:{levelMaterials:['water'],edgeMaterials:{grass},defaultEdge:{cover:.3,shade:.3}}};
 const view={heightSource:{surface,position:({row})=>({row:0,column:row})}};
 assert.equal(edgeMaterial({row:0},view),grass);
 assert.equal(edgeMaterial({row:1},view),undefined);
});

import {DEFAULT_TERRAIN_RELIEF, TERRAIN_EDGE_PROFILES} from '../src/surface/field-surface.mjs';

test('공용 지형 설정은 기존 단차와 재질별 경계 강도를 유지한다',()=>{
 const defaults=DEFAULT_TERRAIN_RELIEF;
 assert.deepEqual(defaults,{smoothSteps:true,stepRiseRatio:.375,cornerRadius:.115,
  defaultEdge:{cover:.42,shade:.30},cliffShadow:.32});
 assert.equal(defaults.defaultEdge,TERRAIN_EDGE_PROFILES.earth);
 assert.ok(TERRAIN_EDGE_PROFILES.grass.cover > defaults.defaultEdge.cover);
 assert.ok(TERRAIN_EDGE_PROFILES.stone.cover < defaults.defaultEdge.cover);
 for(const value of [defaults,TERRAIN_EDGE_PROFILES,...Object.values(TERRAIN_EDGE_PROFILES)])assert.ok(Object.isFrozen(value));
});

test('경사 측벽은 인접한 수직벽의 세로 무늬 배율을 유지하고 삼각형 끝에서 닫힌다',()=>{
 const layer=(left,right)=>{
  const points=[{x:0,y:0},{x:40,y:20},{x:40,y:20+right},{x:0,y:left}];
  return buildContinuousCliffLayers(points,{width:128,height:128},{column:0,row:0},{tileWidth:80})[0];
 };
 const slope=layer(18,21);
 assert.equal(slope.uvCorners[7],layer(18,18).uvCorners[7]);
 assert.equal(slope.uvCorners[5],layer(21,21).uvCorners[5]);
 assert.equal(layer(18,0).uvCorners[5],0);
 assert.equal(layer(0,18).uvCorners[7],0);
 assert.deepEqual(layer(150,75).uvCorners,[0,0,1/3,0,1/3,.5,0,1]);
});

test('실제 턱이 남는 한 단과 절벽은 모든 재질에서 높은 쪽에만 같은 선을 그린다',()=>{
 for(const drop of [1,3]){
  for(const rotation of [0,1,2,3]){
   const options={...metrics,rotation};
   const cell={column:1,row:1};
   let expected;
   for(const defaultEdge of Object.values(TERRAIN_EDGE_PROFILES)){
    const surface={columns:3,rows:3,elevations:[[0,0,0],[0,drop,0],[0,0,0]],
     terrainRelief:{...DEFAULT_TERRAIN_RELIEF,defaultEdge,levelMaterials:[]}};
    const borders=buildElevationBorders(cell,surface,options);
    assert.equal(borders.length,4);
    assert.deepEqual(buildElevationBorders({column:1,row:0},surface,options),[]);
    const strokes=buildRimStrokes(borders,cell,options);
    expected??=strokes;
    assert.deepEqual(strokes,expected);
    for(const {points} of borders){
     const layers=strokes.filter(line=>line.points[0].x===points[0].x && line.points[0].y===points[0].y);
     assert.equal(layers.length,drop===1?2:3);
     for(const layer of layers)assert.deepEqual(layer.points.at(-1),points[1]);
     assert.equal(layers.at(-1).style.alpha,drop===1 ? .42 : .54);
    }
   }
  }
 }
});

test('윗면 밝은 선은 네 방향에서 높은 셀 안쪽에만 나타나며 화면 배율에 맞춘다',()=>{
 const cell={column:1,row:1};
 for(const drop of [1,4]){
  const surface={columns:3,rows:3,elevations:[[0,0,0],[0,drop,0],[0,0,0]]};
  for(const border of buildElevationBorders(cell,surface,metrics)){
   const layers=buildRimStrokes([border],cell,metrics);
   const light=layers.at(-2),outline=layers.at(-1);
   assert.equal(insetRim(outline.points,outline.insetPixels,1),outline.points);
   for(const scale of [.5,1,2,4]){
    const points=insetRim(light.points,light.insetPixels,scale);
    const [a,b]=outline.points;
    const dx=points[0].x-a.x,dy=points[0].y-a.y;
    assert.ok((b.x-a.x)*dy-(b.y-a.y)*dx>0);
    assert.ok(Math.abs(Math.hypot(dx,dy)-Math.min(scale,2)*(light.style.width+outline.style.width)/2)<1e-8);
   }
  }
 }
});
