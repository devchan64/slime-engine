import test from 'node:test';
import assert from 'node:assert/strict';
import {battleBodyHeight,battleSheetScale,calculateBattleComposition} from '@slime/engine/battle';

test('준비 전면선 간격은 체급과 좌우 반전, 공격 순서와 무관하다',()=>{
  for(const scale of [.5,1,1.5,2])for(const manual of [undefined,0,18]){
    const geometries=[{anchorX:40,minimumX:15,maximumX:70}];
    const actors=[{side:'enemy',scale,mirror:true,geometries,frontDistance:manual},
      {side:'ally',scale:1,mirror:false,geometries}];
    const layout=calculateBattleComposition({actors,width:720,baseHeight:80,contactBodyGapRatio:.12,initialGapViewportRatio:.18});
    assert.equal(layout.scale,1);
    const gap=layout.positions[0]-(manual??30)*scale-layout.positions[1]-30;
    assert.ok(Math.abs(gap-129.6)<1e-8);
    assert.ok(Math.abs(gap-layout.approachDistance-9.6)<1e-8);
  }
});

test('신장과 동작별 기준선은 각각 한 번 적용한다',()=>{
  assert.equal(battleBodyHeight(80,110,2),88);
  assert.equal(battleBodyHeight(80,undefined,2),160);
  assert.equal(battleSheetScale(88,220,.3,2),.4);
  assert.equal(battleSheetScale(88,undefined,.3,2),.6);
  assert.throws(()=>battleSheetScale(88,0));
});
