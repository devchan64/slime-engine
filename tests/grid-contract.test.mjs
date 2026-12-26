import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {shouldMirrorActorSprite} from '../dist/actor/facing.js';
import {canTraverseBridgeEdge, enumerateBridgeCells} from '../src/surface/terrain-bridges.mjs';
import {resolveBillboardAnchorOffset, resolveBillboardIntersectionOffset} from '../src/field/placement.mjs';

const INTERSECTION_MODE = 'tile-intersection';
const cases = JSON.parse(readFileSync(new URL('../contracts/grid.json', import.meta.url), 'utf8'));

test('서버의 네 논리 방향을 각 화면 회전에 맞게 표시한다', () => {
  for (const {facing, mirror} of cases.directions) {
    assert.deepEqual([0, 1, 2, 3].map(rotation => shouldMirrorActorSprite(facing, rotation)), mirror);
  }
});

test('교량 내부의 측면 진입과 이탈을 막는다', () => {
  for (const {start, end, middle, side} of cases.bridges) {
    const bridge = {start, end};
    const field = {bridges: [bridge]};
    assert.deepEqual(enumerateBridgeCells(bridge), [start, middle, end]);
    assert.equal(canTraverseBridgeEdge(start, middle, field), true);
    assert.equal(canTraverseBridgeEdge(side, middle, field), false);
    assert.equal(canTraverseBridgeEdge(middle, side, field), false);
  }
});

test('빌보드 기준점과 아랫변 중심이 Python 검사기의 격자 오프셋과 일치한다', () => {
  for (const {properties, offsets} of cases.billboards) {
    const points = [resolveBillboardAnchorOffset(properties)];
    if (properties.billboardAnchorMode === INTERSECTION_MODE) {
      points.unshift(resolveBillboardIntersectionOffset(properties));
    }
    assert.deepEqual(points.map(({column, row}) => [column, row]), offsets);
  }
});
