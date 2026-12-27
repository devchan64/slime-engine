import test from 'node:test';
import assert from 'node:assert/strict';
import {
  prepareBattlePlayback, advanceBattlePlayback, hasPresentationPlaybackCompleted, selectPresentationReactionResult,
  transformSpriteHitPoint, renderBattleSceneFrame, calculateBattleActorBounds,
} from '@slime/engine/battle';

test('공격 시트의 추가 접촉은 피해를 복제하지 않고 지연된 프레임에서도 한 번씩만 재생된다', () => {
  const plan = prepareBattlePlayback({
    frameDurations:[100,100,100], hasAttackClip:true, humanSlash:false,
    contactFrameIndices:[0,2], result:{damage:15, presentationHitTimesMs:[0]},
    layoutDuration:50, recoveryDuration:100, effectDuration:100, hurtDuration:200,
  });
  assert.deepEqual(plan.hitTimes,[0,200]);
  assert.equal(plan.hitMarkers[1].result.visualOnly,true);
  assert.equal(plan.hitMarkers[1].result.damage,undefined);
  const options = {
    active:true, layoutDuration:50, attackStart:plan.attackStart, clipDuration:plan.clipDuration,
    markers:plan.hitMarkers, riseMs:50, recoveryMs:100, hitRatio:1, guardRatio:0.5, missRatio:0.2,
  };
  let previousClip = -1;
  let reaction = {lastHitTime:null,lastObserved:null,initial:0,peak:0};
  for (const [elapsed, expected] of [[49,[]],[50,[0]],[490,[1]],[491,[]]]) {
    const frame = advanceBattlePlayback({...options,elapsed,previousClip,reaction});
    assert.deepEqual(frame.clock.crossed,expected);
    previousClip = frame.clock.previousClip;
    reaction = frame.reaction;
  }
  assert.equal(hasPresentationPlaybackCompleted(600,plan.totalDuration,110,100,100,200),false);
  assert.equal(hasPresentationPlaybackCompleted(690,plan.totalDuration,200,100,100,200),true);
});

test('반전된 피격점과 배치 경계는 같은 앵커와 배율을 쓴다', () => {
  const frame={anchorX:4,anchorY:8,hitX:6,hitY:3,minimumX:1,maximumX:9,width:10,height:10};
  assert.deepEqual(transformSpriteHitPoint(frame,{x:20,y:30,scale:2,rotation:0,flipped:true}),{x:16,y:20});
  assert.deepEqual(calculateBattleActorBounds([frame],true,2,'enemy'),
    {side:'enemy',minimumOffsetX:-10,maximumOffsetX:6});
});

test('서로 다른 그림자 레이어를 사용하면 그리기 전에 중단한다', () => {
  assert.throws(()=>renderBattleSceneFrame({actors:[{shadows:{}},{shadows:{}}]}),/그림자 레이어/);
});
test('명중 프레임 정렬은 원본 시각을 유지하고 시각 효과에 피해를 복제하지 않는다',async()=>{
  const {alignHitMarkers}=await import('@slime/engine/battle/actionTimeline');
  const markers=[{time:0,result:{damage:10}}];
  const options={frameDurations:[100,100,100],hasAttackClip:true,humanSlash:false,contactFrameIndices:[1,2]};
  const plan=alignHitMarkers(options,markers,false);
  assert.deepEqual(plan.hitTimes,[100,200]);
  assert.equal(plan.hitMarkers[1].result.damage,undefined);
  assert.deepEqual(markers,[{time:0,result:{damage:10}}]);
});

test('동시 타격은 사망을 먼저, 동순위에서는 원래 순서를 유지한다', () => {
  const legacy = {};
  const hit = {outcome: 'hit'};
  const lethal = {outcome: 'guarded', targetHealthDepleted: true};
  const miss = {outcome: 'miss'};
  assert.equal(selectPresentationReactionResult([legacy, hit]), legacy);
  assert.equal(selectPresentationReactionResult([hit, legacy]), hit);
  assert.equal(selectPresentationReactionResult([miss, legacy, lethal]), lethal);
  assert.equal(selectPresentationReactionResult([{outcome: 'unknown'}, miss]), miss);
  assert.throws(() => selectPresentationReactionResult([]), /타격 결과/);
});
