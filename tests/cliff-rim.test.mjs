import test from 'node:test';
import assert from 'node:assert/strict';
import {FIELD_RENDER_METRICS as metrics,FIELD_HEIGHT_CHANGE_STYLE} from '../src/core/render-constants.mjs';
import {buildElevationBorders,buildFieldElevationEdges} from '../src/field/terrain.mjs';
import {buildRimStrokes} from '../src/field/cliff-rim.mjs';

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
 const [step]=buildRimStrokes([borders[0]],cell,metrics);
 const cliff=buildRimStrokes([borders[1]],cell,metrics);
 assert.equal(step.style.width,1);
 assert.ok(step.style.alpha>0 && step.style.alpha<=.25);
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
