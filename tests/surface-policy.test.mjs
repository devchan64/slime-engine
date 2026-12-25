import test from 'node:test';
import assert from 'node:assert/strict';
import {findSurfaceStair,readRoadSurfaceVertexHeight} from '@slime/engine/surface';
import {elevationTileAt} from '@slime/engine/camera/elevation';
import {resolveGuardDisplayPlacement} from '@slime/engine/field';
import {resolveBridgeTextureKeys} from '@slime/engine/field/bridge-geometry';

test('폐기된 계단 목록과 색인은 평지의 선택과 경비센터 배치를 바꾸지 않는다',()=>{
  const cell={column:0,row:0}, gate={column:2,row:0};
  const map={columns:3,rows:2,terrainRows:['ggp','ggp'],terrainCodes:{g:'grass',p:'road'}};
  const stair={cell,lower:{column:1,row:0}};
  const expected=resolveGuardDisplayPlacement(gate,map);
  for(const metadata of [{elevationTiles:[stair]},{elevationTileIndex:new Map([['0,0',stair]])}]){
    const legacy={...map,...metadata};
    assert.equal(findSurfaceStair(cell,legacy),undefined);
    assert.equal(elevationTileAt(cell,legacy),undefined);
    assert.deepEqual(resolveGuardDisplayPlacement(gate,legacy),expected);
  }
});
test('도로 보정과 교량 텍스처는 소비자가 지정한다',()=>{
  const map={columns:2,rows:1,terrainRows:['pp'],terrainCodes:{p:'paving'},elevations:[[1,0]]};
  const height=surface=>readRoadSurfaceVertexHeight({column:0,row:0},.5,.5,surface);
  assert.equal(height(map),1);
  assert.equal(height({...map,smoothPavedRoads:true}),.5);
  assert.deepEqual(resolveBridgeTextureKeys('stone',{stone:'deck',connection:'joint'}),['deck','joint']);
});

