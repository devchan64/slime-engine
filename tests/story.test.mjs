import test from 'node:test';
import assert from 'node:assert/strict';
import {openReading, readingFrame, readingDelayMs} from '../dist/story/index.js';

test('재접속 시 같은 요청만 복원하고 메모리 기록을 우선한다', () => {
  const values = new Map();
  const storage = {key:'reading', open:()=>({
    getItem:key=>values.get(key), setItem:(key,value)=>values.set(key,value)
  })};
  openReading('a',{storage}).save(2);
  assert.equal(values.get('reading'),'{"key":"a","page":2}');
  assert.equal(openReading('a',{storage}).restore(),2);
  assert.equal(openReading('b',{storage}).restore(),0);
  const memory = {current:{key:'a',page:1}};
  assert.equal(openReading('a',{memory,storage}).restore(),1);
  values.set('reading','{');
  assert.equal(openReading('a',{storage}).restore(),0);
});

test('저장소 접근이 막혀도 메모리 진행을 유지한다', () => {
  const memory = {current:null};
  const reading = openReading('a',{memory,storage:{key:'x',open(){throw Error()}}});
  assert.equal(reading.restore(),0);
  reading.save(3);
  assert.throws(()=>reading.save(-1), RangeError);
  assert.equal(reading.restore(),3);
});

test('대사 종료 뒤 본문을 표시하며 잘못된 위치는 보정한다', () => {
  assert.deepEqual(readingFrame(['x'],0),{page:0,turn:'x',nextPage:1});
  assert.deepEqual(readingFrame(['x'],9),{page:1,turn:undefined,nextPage:null});
  assert.equal(readingFrame(undefined,0).nextPage,null);
  assert.equal(readingFrame(['x'],-1).page,0);
  assert.equal(readingDelayMs('대사',2),985);
  assert.throws(()=>readingDelayMs('',0), RangeError);
});

test('연출 전후 설정은 유지하고 다른 구간이나 재진입에는 넘기지 않는다', async () => {
  const {ReadingPlayback} = await import('../dist/story/index.js');
  const first = ReadingPlayback.forScope(undefined, 'a');
  first.setAutomatic(true);
  assert.equal(first.cycleSpeed(),1.5);
  const next = ReadingPlayback.forScope(first, 'a');
  assert.equal(next.automatic,true);
  assert.equal(next.speed,1.5);
  assert.equal(next.cycleSpeed(),2);
  next.setAutomatic(false);
  assert.equal(ReadingPlayback.forScope(next,'a').automatic,false);
  assert.equal(next.speed,2);
  const other = ReadingPlayback.forScope(next,'b');
  assert.equal(other.speed,1);
  assert.equal(other.automatic,false);
  assert.equal(ReadingPlayback.forScope(next,undefined),undefined);
  assert.equal(next.cycleSpeed(),1);
});

test('같은 요청과 구간의 문장, 자동 재생과 배속을 함께 복원한다', async () => {
  const {ReadingPlayback} = await import('../dist/story/index.js');
  let raw;
  const storage = {key:'reading',open:()=>({getItem:()=>raw,setItem:(_,value)=>{raw=value}})};
  const playback = new ReadingPlayback('a');
  playback.setAutomatic(true);
  playback.cycleSpeed();
  const reading = openReading('one',{storage,playback});
  function resume(key='one', scope='a') {
    const player = new ReadingPlayback(scope);
    const page = openReading(key,{storage,playback:player}).restore();
    return [page,player.automatic,player.speed];
  }
  reading.save(0);
  assert.deepEqual(resume(),[0,true,1.5]);
  reading.save(2);
  assert.deepEqual(resume(),[2,true,1.5]);
  assert.deepEqual(resume('two'),[0,false,1]);
  assert.deepEqual(resume('one','b'),[2,false,1]);
  playback.setAutomatic(false);
  playback.cycleSpeed();
  reading.save(2);
  assert.deepEqual(resume(),[2,false,2]);
  for (const settings of [undefined,{scope:'a',automatic:'false',speed:2},{scope:'a',automatic:true,speed:0}]) {
    raw=JSON.stringify({key:'one',page:2,playback:settings});
    assert.deepEqual(resume(),[2,false,1]);
  }
});
