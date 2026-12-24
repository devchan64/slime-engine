import test from 'node:test';
import assert from 'node:assert/strict';
import {CellAnimation} from '@slime/engine/animation';
import {loadMapResourceImages} from '@slime/engine/resources';
import {FIELD_RENDER_METRICS} from '@slime/engine/core';
import {projectSurfaceCell} from '@slime/engine/surface';
import * as field from '@slime/engine/field';

test('필드와 지형이 같은 투영 함수와 상수를 사용한다', () => {
  assert.equal(field.projectSurfaceCell, projectSurfaceCell);
  assert.equal(field.FIELD_RENDER_METRICS, FIELD_RENDER_METRICS);
});

test('서로 다른 키가 같은 이미지를 요청하면 한 번만 로드한다', async () => {
  let calls = 0;
  const result = await loadMapResourceImages([{key:'a',url:'tile'}, {key:'b',url:'tile'}], {
    loadImage: async () => ({id: ++calls})
  });
  assert.equal(calls, 1);
  assert.equal(result.a, result.b);
});

test('반복 클립 경계에서 첫 프레임으로 돌아간다', () => {
  const frames = ['a','b'].map((frameId,x) => ({
    frameId, rect:{x,y:0,width:1,height:1}, anchor:{x:0,y:0}
  }));
  const animation = new CellAnimation({
    animationId:'idle', version:'v1', sheet:{width:2,height:1}, frames,
    clips:[{clipId:'idle',action:'idle',direction:'down_left',loop:true,nextClipId:null,
      frames:frames.map(({frameId})=>({frameId,durationMs:100}))}]
  });
  assert.equal(animation.sample('idle',199).frame.frameId,'b');
  assert.equal(animation.sample('idle',200).frame.frameId,'a');
});
