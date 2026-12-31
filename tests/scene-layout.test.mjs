import test from 'node:test';
import assert from 'node:assert/strict';
import {sampleActorRoute} from '@slime/engine/actor/routeSample';
import {fieldRouteFootprints} from '@slime/engine/actor/fieldRouteFootprints';
import {insideLabelOutline,transformLabelOutline} from '@slime/engine/town/labelPicking';
import {roadCoverage} from '@slime/engine/field/roadBlend';
import {roadConnections} from '@slime/engine/field/tileConnections';

test('경로 종료 시 다음 칸을 비우고 중복 점은 발자국 좌우 순서에 영향을 주지 않는다',()=>{
 const start={x:0,y:0},end={x:8,y:0};
 assert.deepEqual(sampleActorRoute(start,[end],200,100),{cell:end,to:undefined,progress:0,moving:false,frameMs:0});
 const marks=fieldRouteFootprints([start,start,end],1,0);
 assert.deepEqual(marks.map(({x,y})=>[x,y]),[[2,-1],[6,1]]);
});

test('회전한 명패의 내부만 선택한다',()=>{
 const outline=transformLabelOutline([{x:0,y:0},{x:4,y:0},{x:4,y:2},{x:0,y:2}],[0,1,-1,0,5,1]);
 assert.equal(insideLabelOutline({x:4,y:3},outline),true);
 assert.equal(insideLabelOutline({x:5,y:3},outline),false);
});

test('연결 비트에는 통행 가능한 방향만 남고 단일 재질의 밀도는 일정하다',()=>{
 const road=new Set(['0,0','1,0','0,1']);
 assert.equal(roadConnections({column:0,row:0},{},road,(_,next)=>next.row===1),4);
 assert.equal(roadCoverage(511,.5,.5),1);
 assert.equal(roadCoverage(0,.5,.5),0);
});
