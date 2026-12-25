import test from 'node:test';
import assert from 'node:assert/strict';
import {resolveMapBufferSize} from '@slime/engine/core';

test('맵 버퍼는 FIT의 제한 변과 기기 배율을 사용하고 4:3을 보존한다', () => {
  assert.deepEqual(resolveMapBufferSize(814, 620), {width:832, height:624});
  assert.deepEqual(resolveMapBufferSize(1200, 610), {width:832, height:624});
  assert.deepEqual(resolveMapBufferSize(416, 410, 2), {width:832, height:624});
  assert.deepEqual(resolveMapBufferSize(320, 240), {width:640, height:480});
  assert.deepEqual(resolveMapBufferSize(814, 620, 2), {width:1280, height:960});
});

test('숨긴 부모 영역과 잘못된 배율은 버퍼 생성 전에 거부한다', () => {
  for (const value of [0, -1, NaN, Infinity]) {
    assert.throws(() => resolveMapBufferSize(value, 600), RangeError);
    assert.throws(() => resolveMapBufferSize(800, value), RangeError);
    assert.throws(() => resolveMapBufferSize(800, 600, value), RangeError);
  }
});
