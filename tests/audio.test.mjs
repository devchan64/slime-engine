import test from 'node:test';
import assert from 'node:assert/strict';
import {createMusicPlayer} from '@slime/engine/audio';

function fixture() {
  const requests = [], states = [];
  const page = new EventTarget();
  const audio = {
    paused:true, src:'', currentTime:0,
    play() {
      this.paused = false;
      return new Promise((resolve,reject)=>requests.push({resolve,reject}));
    },
    pause(){ this.paused = true; },
    load(){ this.currentTime = 0; this.error = null; },
    removeAttribute(key){ this[key] = ''; }
  };
  const player = createMusicPlayer(status=>states.push(status),audio,page);
  return {audio,page,player,states,requests};
}

test('재생 도중 음량, 탭 전환, 해제와 재사용', async()=>{
  const {player,audio,page,requests,states} = fixture();
  player.update('a',0.5);
  assert.equal(audio.loop,true);
  requests[0].resolve();
  await Promise.resolve();
  audio.currentTime=15;
  player.update('a',0);
  assert.equal(audio.paused,true);
  page.hidden=true;
  page.dispatchEvent(new Event('visibilitychange'));
  player.update('a',1);
  assert.equal(requests.length,1);
  page.hidden=false;
  page.dispatchEvent(new Event('visibilitychange'));
  assert.equal(requests.length,2);
  assert.equal(audio.currentTime,15);
  assert.throws(()=>player.update('b',NaN),RangeError);
  assert.equal(audio.src,'a');
  player.dispose();
  player.dispose();
  requests[1].resolve();
  await Promise.resolve();
  player.update('b',1);
  page.dispatchEvent(new Event('keydown'));
  assert.equal(audio.src,'');
  assert.equal(requests.length,2);
  assert.deepEqual(states,['playing','idle']);
});

test('A → B → A 전환 뒤 이전 요청 무시와 자동재생 복구',async()=>{
  const {player,audio,page,requests,states}=fixture();
  for(const url of ['a','b','a']) player.update(url,1);
  requests[0].reject(new Error());
  requests[1].resolve();
  await Promise.resolve();
  assert.deepEqual(states,[]);
  audio.paused=true;
  requests[2].reject(new DOMException('', 'NotAllowedError'));
  await Promise.resolve();
  page.dispatchEvent(new Event('pointerdown'));
  requests[3].resolve();
  await Promise.resolve();
  assert.deepEqual(states,['blocked','playing']);
  audio.error={};
  audio.onerror();
  assert.equal(states.at(-1),'error');
  player.update('',0);
  assert.equal(states.at(-1),'idle');
  assert.equal(audio.src,'');
  player.dispose();
});
