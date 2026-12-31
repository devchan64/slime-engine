import {test} from 'node:test';
import assert from 'node:assert/strict';
import {movementReserveColors} from '../dist/battle/movementReserve.js';

test('도착 가능 구간 네 종류를 구분하고 구형·미지원·중단 경로는 제외한다', () => {
  const moves = ['both','attack','conditional','low',undefined,'unknown'].map((apReserve, column) =>
    ({position:{column,row:0},apReserve}));
  moves.push({position:{column:6,row:0},apReserve:'both',maxReachableSteps:2});
  const colors = movementReserveColors(moves, p => String(p.column));
  assert.deepEqual([...colors.keys()],['0','1','2','3']);
  assert.equal(new Set(colors.values()).size,4);
});
