import test from 'node:test';
import assert from 'node:assert/strict';
import {resolveFieldSceneryPlacement,buildBillboardShadowLayers,buildBillboardShadowPolygon,buildBuildingShadowLayers,drawBillboardContactShadow,drawTerrainShadowLayers} from '../src/field/field-renderer.mjs';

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

test('비대칭 접지 윤곽은 정면 고정 장식에서만 이미지 기준으로 유지된다', () => {
 const record = {kind:'decoration',position:{column:1,row:1},billboardAnchorMode:'tile-intersection',
  shadowCoordinateVersion:2,shadowSizeVersion:2,groundFootprintColumns:2,groundFootprintRows:1,
  shadowOffsetColumn:-.16,shadowOffsetRow:-.17,shadowScaleX:.89,shadowScaleY:.3,anchorX:0,anchorY:-.23};
 function relativeOutline(object, rotation) {
  const options = {rotation,tileWidth:80,tileHeight:40};
  const {screen} = resolveFieldSceneryPlacement(object,center,options);
  let outline;
  const scene = {add:{graphics:()=>({setDepth(){return this},fillStyle(){},fillPoints(points){outline??=points}})}};
  drawBillboardContactShadow(scene,object,screen,100,options);
  return outline.map(p=>[p.x-screen.x,p.y-screen.y].map(value=>Number(value.toFixed(6))));
 }
 for(const shadowShape of [undefined,'circle','rectangle']){
  const object = {...record,shadowShape};
  for(const turn of [1,2,3]) assert.deepEqual(relativeOutline(object,turn),relativeOutline(object,0));
 }
 for(const legacy of [{...record,shadowCoordinateVersion:1},{...record,kind:'billboard'}])
  assert.notDeepEqual(relativeOutline(legacy,1),relativeOutline(legacy,0));
});

test('열 정렬 장식은 회전한 열의 투영선에서 양 끝과 그림자 중심을 유지한다', () => {
 const record={kind:'decoration',position:{column:0,row:0},billboardAnchorMode:'tile-intersection',
  alignToColumn:true,shadowCoordinateVersion:2,shadowSizeVersion:2,groundFootprintColumns:3,
  groundFootprintRows:1,anchorX:-.3,anchorY:.6,shadowScaleX:1,shadowScaleY:.7};
 const centers=[[40,20],[-40,20],[-40,-20],[40,-20]];
 for(const [rotation,[x,y]] of centers.entries()){
  const options={rotation,tileWidth:80,tileHeight:40};
  const {screen}=resolveFieldSceneryPlacement(record,{x:0,y:0},options);
  const sign=rotation%2 ? -1 : 1;
  near(screen.x-x,sign*(-4));
  near(screen.y-y,54);
  let outline;
  const scene={add:{graphics:()=>({setDepth(){return this},fillStyle(){},fillPoints(points){outline??=points}})}};
  drawBillboardContactShadow(scene,record,screen,100,options);
  near(outline.reduce((sum,p)=>sum+p.x,0)/outline.length,x);
  assert.ok(sign*outline.reduce((sum,p)=>sum+(p.x-x)*(p.y-y),0)>0);
 }
});

test('곡선 접지 조각은 단차에서 잘리고 본체 아래에 남으며 함께 해제된다',()=>{
 const options={shadowSurface:{columns:2,rows:1,elevations:[[0,1]]},tileWidth:80,tileHeight:40};
 const layers=[{alpha:.35,points:[{x:-50,y:-30},{x:100,y:-30},{x:100,y:50},{x:-50,y:50}]}];
 let removed=0;
 const tiles=[];
 const scene={add:{graphics(){
  const tile={
   setDepth(z){this.z=z;return this;},
   fillStyle(color,alpha){this.alpha=alpha;},
   fillPoints(points){this.points=points;},
   destroy(){removed++;},
  };
  tiles.push(tile);
  return tile;
 }}};
 const draw=opts=>drawTerrainShadowLayers(scene,{column:0,row:0},{x:0,y:0},layers,-50,opts);
 assert.equal(draw({...options,billboardShadows:false}),null);
 const shadow=draw(options);
 assert.equal(tiles.length,1);
 assert.ok(tiles[0].z < -50);
 assert.equal(tiles[0].alpha,.35);
 assert.ok(tiles[0].points.every(p=>Math.abs(p.x)/40+Math.abs(p.y)/20<=1.000001));
 shadow.destroy();
 assert.equal(removed,1);
});

test('연결된 열 끝은 바깥 윤곽과 안쪽 농도층 모두 이웃 단면까지 닿는다',()=>{
 for(let rotation=0;rotation<4;rotation++){
  for(const scale of [1,.55]){
   const points=buildBillboardShadowPolygon(3,1,center,{tileWidth:80,tileHeight:40,rotation,
    columnJoins:{end:1.5}},scale);
   const columns=points.map(p=>{
    const x=(p.x-center.x)/80,y=(p.y-center.y)/40;
    return [y+x,y-x,-y-x,x-y][rotation];
   });
   near(Math.max(...columns),1.5);
   near(Math.min(...columns),-1.5*scale);
  }
 }
});
