import test from 'node:test';
import assert from 'node:assert/strict';
import {AnimationPlayer, CellActor, CellAnimation} from '@slime/engine/animation';
import {sampleBattleActorPlayback} from '@slime/engine/battle';
import {FieldMotion} from '@slime/engine/actor';

const direction = 'down_left';
const sheet = {width:4,height:1};
const animation = new CellAnimation({
  animationId:'hero',version:'v1',sheet,
  frames:['a','b','c','d'].map((frameId,x)=>({frameId,rect:{x,y:0,width:1,height:1},anchor:{x:0,y:0}})),
  clips:['attack','idle','stop'].map((action,index)=>({
    action,clipId:action,direction,loop:index===1,nextClipId:index===0?'idle':null,
    frames:[['a'],['b','c'],['d']][index].map(frameId=>({frameId,durationMs:100})),
  })),
  markers:[{clipId:'attack',frameIndex:0,type:'hit'},{clipId:'idle',frameIndex:1,type:'hurtStart'}],
});

test('자동 연결 후 현재 동작을 유지하고 이전 공격을 다시 시작한다',()=>{
  const image={setScale(){return this},once(){},setTexture(key,name){this.name=name;return this},setOrigin(){}};
  const scene={time:{now:0},events:{on(){},once(){}},add:{image:()=>image},
    textures:{exists:()=>true,get:()=>({getSourceImage:()=>sheet,has:()=>false,add:()=>true})}};
  const actor=new CellActor(scene,'hero',animation,{action:'attack',direction,x:0,y:0,scale:1});
  scene.time.now=250;
  actor.play('idle',direction);
  assert.equal(image.name,'cell:hero@v1:c');
  actor.play('attack',direction);
  assert.equal(image.name,'cell:hero@v1:a');
  actor.update(scene.time.now=500);
  actor.play('attack',direction);
  assert.equal(image.name,'cell:hero@v1:a');
});

test('지연된 갱신에서도 진입·종료·반복 마커를 차례대로 한 번씩 보낸다',()=>{
  const player=new AnimationPlayer(animation,'attack');
  const events=player.update(400);
  player.queue('stop');
  assert.deepEqual([...player.update(200)].map(e=>e.type),['loop','complete']);
  assert.deepEqual([...events].map(e=>e.type),['hit','complete','hurtStart','loop','hurtStart']);
  assert.equal(player.getState().completed,true);
  assert.deepEqual([...player.update(100)],[]);
  player.queue('attack');
  assert.deepEqual([...player.update(0)].map(e=>e.type),['hit']);
  assert.deepEqual([...player.update(0)],[]);
});

test('일시정지·배속·탐색과 예약 취소, 잘못된 입력 후 상태 유지',()=>{
  const player=new AnimationPlayer(animation,'attack');
  player.pause();
  player.update(500);
  player.setSpeed(2);
  player.resume();
  player.update(75);
  assert.equal(player.getState().elapsedMs,50);
  player.queue('stop');
  const before=player.getState();
  for(const invalid of [()=>player.play('missing'),()=>player.update(-1),()=>player.seek(NaN),()=>player.setSpeed(0)]){
    assert.throws(invalid);
    assert.deepEqual(player.getState(),before);
  }
  player.update(75);
  assert.equal(player.getState().clipId,'stop');
  player.interrupt('attack');
  player.queue('stop');
  player.seek(250);
  assert.equal(player.getState().frame.frameId,'c');
  player.restart();
  assert.equal(player.getState().frame.frameId,'b');
});

test('회피·면역·치유 시 타격 시계 초기화가 대기 동작을 되감지 않는다',()=>{
  for(const outcome of ['miss','immune','healing']){
    const state=sampleBattleActorPlayback({isAttacker:false,isTarget:true,attackActive:true,
      clipElapsed:500,attackElapsed:500,reactionElapsed:0,hurtDuration:300,outcome});
    assert.equal(state.hurtActive,false);
    assert.equal(state.idleTime,500);
  }
});

test('세 칸 이동 후 정지 시간을 제외하고 10·12·15프레임 걷기를 각각 이어간다',()=>{
  const motion=new FieldMotion(4000/6);
  const move=(column,now)=>motion.sync('field',[{id:'hero',cell:{column,row:0},point:{x:column,y:0,depth:1}}],now);
  move(0,0); move(1,10); move(2,20); move(3,30);
  assert.equal(motion.totalWalkingMilliseconds('hero',2500),undefined);
  move(4,3000);
  const walked=motion.totalWalkingMilliseconds('hero',3000);
  assert.deepEqual([1667,2000,2500].map(duration=>walked%duration),[333,0,2000]);
});

test('직선에서 발 자세 유지 중 변위를 줄이고 출발과 도착에서만 속도를 낮춘다',()=>{
  const motion=new FieldMotion(1000/1.5,{walkingFps:6});
  const move=(column,now)=>motion.sync('road',[{id:'hero',cell:{column,row:0},point:{x:column*64,y:0,depth:1}}],now);
  move(0,0); move(1,0); move(2,250); move(3,400);
  const x=ms=>192+motion.offset('hero',ms).x;
  assert.ok(x(10)<0.3 && 192-x(1990)<0.3);
  assert.ok(x(1000/1.5+5)-x(1000/1.5-5)>0.95);
  assert.ok(x(958)-x(875)<7);
  for(let ms=1;ms<=2000;ms++) assert.ok(x(ms)>x(ms-1));
  assert.equal(x(2000),192);
});

test('감속 중 뒤늦게 다음 칸이 확정되어도 현재 위치가 바뀌지 않는다',()=>{
  const motion=new FieldMotion(1000,{walkingFps:6});
  const move=(column,now)=>motion.sync('road',[{id:'hero',cell:{column,row:0},point:{x:column*64,y:0,depth:1}}],now);
  move(0,0); move(1,0);
  const before=64+motion.offset('hero',930).x;
  move(2,930);
  assert.ok(Math.abs(128+motion.offset('hero',930).x-before)<1e-9);
  assert.equal(motion.movementElapsedMilliseconds('hero',1000),1000);
});

test('접지 보정은 지면 이동을 상쇄하고 회전 직후 경로를 잘라도 자세를 보존한다',()=>{
  const motion=new FieldMotion(1000/1.5,{walkingFps:6});
  const move=(column,row,now)=>motion.sync('road',[{id:'hero',cell:{column,row},point:{x:column*40,y:row*20,depth:1}}],now);
  move(0,0,0); move(1,0,0); move(1,1,260);
  assert.equal(motion.walkingContact('hero',0).leavingStop,true);
  const early=motion.walkingContact('hero',210),late=motion.walkingContact('hero',290);
  assert.ok(early.shiftX>0 && late.shiftX<0);
  const distance=motion.offset('hero',290).x-motion.offset('hero',210).x;
  assert.ok(distance+late.shiftX-early.shiftX>0 && distance+late.shiftX-early.shiftX<distance);
  assert.equal(motion.walkingContact('hero',610).approachingStop,true);
  const turn=motion.walkingContact('hero',710);
  assert.ok(turn.turningOut && turn.shiftY>0 && turn.shiftX===0);
  move(1,2,710);
  const trimmed=motion.walkingContact('hero',710);
  assert.ok(trimmed.turningOut && Math.abs(trimmed.shiftY-turn.shiftY)<1e-10);
  assert.equal(motion.walkingContact('hero',1400).leavingStop,false);
  assert.equal(motion.walkingContact('hero',2100),undefined);
});

test('셀 중앙의 지면 변위는 상쇄하고 방향 전환 양쪽에서만 중심을 맞춘다',()=>{
  const motion=new FieldMotion(1000/1.5,{walkingFps:6});
  const move=(column,row,now)=>motion.sync('road',[{id:'hero',cell:{column,row},point:{x:column*40,y:row*20,depth:1}}],now);
  move(0,0,0); move(1,0,0); move(1,1,250);
  const plantedX=now=>motion.offset('hero',now).x+motion.walkingContact('hero',now).shiftX;
  assert.ok(Math.abs(plantedX(220)-plantedX(280))<1e-9);
  assert.equal(motion.walkingContact('hero',0).turnWeight,0);
  assert.ok(motion.walkingContact('hero',666).turnWeight>0.99);
  assert.ok(motion.walkingContact('hero',667).turnWeight>0.99);
  assert.equal(motion.walkingContact('hero',1300).turnWeight,0);
});
