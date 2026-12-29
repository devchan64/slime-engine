import test from 'node:test';
import assert from 'node:assert/strict';
import {resolveFieldSceneryPlacement,buildBillboardShadowLayers,buildBillboardShadowPolygon,buildBuildingShadowLayers,drawBillboardContactShadow} from '../src/field/field-renderer.mjs';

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

test('교차점 장식의 밑부분은 네 시점에서 지면 그림자에 같은 간격으로 붙는다',()=>{
 const scene={add:{graphics:()=>({setDepth(){return this},fillStyle(){},fillPoints(points){outline??=points}})}};
 let outline;
 const decoration={kind:'decoration',position:{column:2,row:4},billboardAnchorMode:'tile-intersection',
  shadowCoordinateVersion:2,groundFootprintRows:1,shadowShape:'circle'};
 // 타일 80×40에서 화면 오른쪽·아래쪽이 양수다. 기본 시점의 이미지 하단과 접지 중심을 명시한다.
 const cases=[
  {object:{...decoration,anchorX:.25,anchorY:0,shadowOffsetColumn:.32,shadowOffsetRow:.17},
   image:[20,20],contact:[[6,9.8],[-19.6,3],[-6,-9.8],[19.6,-3]]},
  {object:{...decoration,anchorX:-.04,anchorY:-.04,groundFootprintColumns:2,shadowOffsetColumn:-.24,shadowOffsetRow:.03},
   image:[16.8,28.4],contact:[[9.2,5.8],[-11.6,4.6],[-9.2,-5.8],[11.6,-4.6]]},
 ];
 for(const {object,image,contact} of cases)for(const scale of [1,2])for(const rotation of [0,1,2,3]){
  const options={rotation,tileWidth:80*scale,tileHeight:40*scale};
  const placement=resolveFieldSceneryPlacement(object,center,options);
  assert.deepEqual(placement.position,resolveFieldSceneryPlacement(object,center).position);
  outline=undefined;
  drawBillboardContactShadow(scene,object,placement.screen,100,options);
  for(const [index,axis] of ['x','y'].entries()){
   const values=outline.map(p=>p[axis]);
   const shadowCenter=(Math.min(...values)+Math.max(...values))/2;
   near(shadowCenter,center[axis]+scale*contact[rotation][index]);
   near(placement.screen[axis]-shadowCenter,scale*(image[index]-contact[0][index]));
  }
 }
});
