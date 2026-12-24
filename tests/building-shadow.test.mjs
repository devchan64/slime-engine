import test from 'node:test';
import assert from 'node:assert/strict';
import {buildBillboardShadowLayers,buildBillboardShadowPolygon,buildBuildingShadowLayers,drawBillboardContactShadow} from '../src/field/field-renderer.mjs';

const center={x:120,y:80};
const base=buildBillboardShadowPolygon(4,4,center,{tileWidth:80,tileHeight:40,shadowShape:'rectangle',shadowScaleX:4.52,shadowScaleY:4.64});
const radius=(layer,key)=>Math.max(...layer.points.map(p=>p[key]-center[key]));
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6);
test('곡물창고의 기본 접지 영역과 누적 농도',()=>{
 const layers=buildBuildingShadowLayers(base,center,{});
 near(radius(layers.at(-1),'x'),183.2*.88);
 near(radius(layers.at(-1),'y'),91.6*.88);
 near(layers.reduce((a,l)=>a+(1-a)*l.alpha,0),.30);
 assert.ok(radius(layers[0],'x')>182);
});
test('두 축을 같은 길이로 확장하고 타일 크기에 비례한다',()=>{
 const layer=buildBuildingShadowLayers(base,center,{shadowGradientStart:1,shadowLength:12},40,20)[0];
 near(radius(layer,'x'),183.2+6*23/24);
 near(radius(layer,'y'),91.6+6*23/24);
});
test('0 길이의 단색과 농도 0도 유지한다',()=>{
 const layers=buildBuildingShadowLayers(base,center,{shadowLength:0,shadowOpacity:0});
 assert.equal(layers.length,1);
 assert.equal(layers[0].alpha,0);
});
test('게임에서 빌보드와 건물은 각각의 기본 농도를 사용한다',()=>{
 const alphas=[];
 const graphic={setDepth(){return this},fillStyle(_,a){alphas.push(a)},fillPoints(){}};
 const render=kind=>drawBillboardContactShadow({add:{graphics:()=>graphic}},{kind,shadowShape:'rectangle',tileAnchor:'center',position:{column:0,row:0}},center,10);
 render('billboard');
 assert.equal(alphas.length,8);
 near(alphas.reduce((a,v)=>a+(1-a)*v,0),.40);
 alphas.length=0;
 render('ward-tower');
 assert.ok(alphas.length>3);
 near(alphas.reduce((a,v)=>a+(1-a)*v,0),.30);
});

test('빌보드는 크기별 단계와 반경 비율을 유지하고 길이와 농도 0을 구분한다',()=>{
 for(const [r,steps] of [[5,6],[20,8],[40,12]]){
  const points=[{x:center.x+2*r,y:center.y+r}];
  const layers=buildBillboardShadowLayers(points,center,{shadowGradientStart:.3,shadowLengthRatio:.5,shadowOpacity:.7});
  assert.equal(layers.length,steps);
  near(radius(layers.at(-1),'x'),.6*r);
  near(radius(layers[0],'y'),r*.8);
  near(layers.reduce((a,l)=>a+(1-a)*l.alpha,0),.7);
 }
 assert.equal(buildBillboardShadowLayers(base,center,{shadowLengthRatio:0}).length,1);
 assert.equal(buildBillboardShadowLayers(base,center,{shadowOpacity:0}).length,0);
 assert.equal(buildBillboardShadowLayers(base,center,{shadowGradientStart:0,shadowLengthRatio:0}).length,0);
});
