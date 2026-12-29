import test from 'node:test';
import assert from 'node:assert/strict';
import {FIELD_RENDER_METRICS as metrics,FIELD_HEIGHT_CHANGE_STYLE} from '../src/core/render-constants.mjs';
import {buildElevationBorders,buildFieldElevationEdges} from '../src/field/terrain.mjs';
import {buildRimStrokes} from '../src/field/cliff-rim.mjs';

test('회전해도 높은 절벽만 윗면 안쪽으로 굽고 판정용 끝점은 유지된다',()=>{
 const cell={column:1,row:1};
 const surface={columns:3,rows:3,elevations:[[0,4,0],[5,5,0],[0,6,0]]};
 for(let rotation=0;rotation<4;rotation++){
  const options={...metrics,rotation};
  const borders=buildElevationBorders(cell,surface,options);
  assert.deepEqual(borders.map(b=>b.drop),[5,1]);
  const strokes=buildRimStrokes(borders,cell,options);
  assert.deepEqual(strokes,buildRimStrokes(borders,cell,options));
  const [wall,step]=buildFieldElevationEdges(cell,surface,options);
  assert.deepEqual(strokes.at(-1),{points:step,style:FIELD_HEIGHT_CHANGE_STYLE});
  const rim=strokes[0].points;
  assert.deepEqual([rim[0],rim.at(-1)],wall);
  const [a,b]=wall;
  for(const point of rim.slice(1,-1)){
   const t=(point.x-a.x)/(b.x-a.x);
   const inset=(point.y-a.y-t*(b.y-a.y))*Math.sign(b.x-a.x);
   assert.ok(inset>0&&inset<=metrics.tileHeight*.095);
  }
 }
});
