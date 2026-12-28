import test from 'node:test';
import assert from 'node:assert/strict';
import {createCharacterStory, outsideStoryRegion, scheduleStoryAdvance} from '../dist/story/index.js';

const story = createCharacterStory({openingSceneId:'start', endingSceneId:'home', endingImage:'home.webp', legacyReleaseEnd:'demo'});
const frame = (sceneId, fields={}, completing=true) => story.present({sceneId, stepId:'a', ...fields}, 'player', completing, false);

test('도입·일반·이전 배포 종료와 실제 엔딩을 구분한다', () => {
  assert.equal(frame('start').summary,false);
  assert.equal(frame('middle').summary,true);
  assert.equal(frame('demo').final,true);
  assert.equal(frame('demo').endingImage,undefined);
  assert.equal(frame('middle',{releaseEnd:true}).endingImage,undefined);
  assert.equal(frame('home',{releaseEnd:false}).endingImage,undefined);
  assert.equal(frame('home',{},false).endingImage,undefined);
  assert.equal(frame('home').endingImage,'home.webp');
  const other=createCharacterStory({openingSceneId:'intro',endingSceneId:'last'});
  assert.equal(other.present({sceneId:'home',stepId:'a'},'player',true,false).ending,false);
});

test('조사 대상 순서와 명시한 빈 선택 및 위치에 따른 숨김을 유지한다', () => {
  const step={sceneId:'town',stepId:'b',targets:['b','c','a'].map(id=>({id,label:id})), findings:{a:'first', b:'second'},
    region:{position:{mapId:'road',column:1,row:1},cells:[{column:2,row:1}]}};
  assert.equal(outsideStoryRegion(step,'road',{column:2,row:1}),false);
  assert.equal(outsideStoryRegion(step,'other',{column:2,row:1}),true);
  const here=story.present(step,'p',false,false);
  assert.deepEqual(here.orderedFindingIds,['b','a']);
  assert.deepEqual(here.optionOrder,['c']);
  assert.deepEqual(here.options,{c:'c'});
  assert.deepEqual(story.present(step,'p',false,true).optionOrder,[]);
  assert.deepEqual(frame('town',{...step,options:[]}).options,{});
  assert.notEqual(here.readingKey,story.present(step,'q',false,false).readingKey);
});

test('연출 대기와 취소는 명령을 보내지 않고 필드 연출은 한 번만 보낸다', async () => {
  const calls=[];
  const step={sceneId:'town',stepId:'b',action:'continue'};
  const submit=value=>calls.push(value);
  assert.equal(scheduleStoryAdvance(step,false,true,submit),undefined);
  scheduleStoryAdvance(step,true,true,submit)();
  scheduleStoryAdvance(step,true,true,submit);
  await new Promise(resolve=>setTimeout(resolve,10));
  assert.deepEqual(calls,['continue']);
});
