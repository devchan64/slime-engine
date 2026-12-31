import type Phaser from 'phaser';
import {findSurfaceStair, readRoadSurfaceVertexHeight, readSurfaceHeight, rotateSurfacePosition, type SurfacePosition, type SurfaceRecord} from '@slime/engine/surface';
import {roadCoverage} from './roadBlend.js';

const SIZE = 128;
const TRANSITION_CACHE_PREFIX = 'field-transition';
const FULL_MASK = 0b111111111;
const BLEND_CENTER = .52;
const BLEND_WIDTH = .24;
type Layer = {kind:string; key:string; mask:number};
const bit = (x:number,y:number) => 1 << (4+3*y+x);

// 두 타일 주기로 이어지는 잡음. 큰 굴곡과 잔풀 크기의 변화를 분리한다.
const noiseTiles = new Map<number,Float32Array>();
function noiseTile(phase:number) {
  const cached = noiseTiles.get(phase);
  if (cached) return cached;
  const values = new Float32Array(SIZE*SIZE);
  function sample(x:number,y:number,step:number) {
    const period = 2*SIZE/step;
    function hash(i:number,j:number) {
      let n = Math.imul(i%period+1,73856093) ^ Math.imul(j%period+1,19349663);
      n = Math.imul(n ^ (n>>>16),0x45d9f3b);
      return ((n ^ (n>>>16))>>>0)/4294967296-.5;
    }
    const i=Math.floor(x/step), j=Math.floor(y/step);
    const u=x/step-i, v=y/step-j;
    return (1-v)*((1-u)*hash(i,j)+u*hash(i+1,j))+v*((1-u)*hash(i,j+1)+u*hash(i+1,j+1));
  }
  for(let y=0;y<SIZE;y++) for(let x=0;x<SIZE;x++) {
    const u=x+(phase&1)*SIZE+.5, v=y+(phase>>1)*SIZE+.5;
    values[y*SIZE+x]=.18*sample(u,v,32)+.12*sample(u,v,8)+.12*sample(u,v,2);
  }
  noiseTiles.set(phase,values);
  return values;
}

function smooth(value:number) {
  const t=Math.max(0,Math.min(1,value));
  return t*t*(3-2*t);
}

// 대각선으로 이어지는 한 칸 폭 지형은 재질과 관계없이 접점을 유지한다.
function diagonalJoins(mask:number, valid:number) {
  const corners=[];
  for(const y of [-1,1]) for(const x of [-1,1]) {
    const diagonal=bit(0,0)|bit(x,y);
    const across=bit(x,0)|bit(0,y);
    const square=diagonal|across;
    const pair=mask & square;
    if((valid & square)===square && (pair===diagonal || pair===across)) {
      corners.push({x:(x+1)/2,y:(y+1)/2});
    }
  }
  return corners;
}

function compose(scene:Phaser.Scene, layers:Layer[], valid:number, phase:number, rotation:number, width:number) {
  const key = [TRANSITION_CACHE_PREFIX,width,...layers.map(layer=>layer.key+'/'+layer.mask),phase,rotation].join(':');
  if (scene.textures.exists(key)) return key;
  const texture = scene.textures.createCanvas(key,SIZE,SIZE);
  if (!texture) throw Error('필드 재질 경계 합성 실패');
  const ctx = texture.context;
  const noise = noiseTile(phase);
  // 세 재질 이상이면 중간층만 별도 캔버스에서 마스킹해 앞쪽 재질을 보존한다.
  const scratch = layers.length>2 ? document.createElement('canvas') : undefined;
  if (scratch) scratch.width=scratch.height=SIZE;
  const buffer=scratch?.getContext('2d');
  ctx.save();
  let remaining=valid;
  for(const [index,{key:sourceKey,mask}] of layers.entries()) {
    const source=scene.textures.get(sourceKey).getSourceImage() as HTMLImageElement;
    if(index===layers.length-1) {
      ctx.drawImage(source,0,0,SIZE,SIZE);
      break;
    }
    const target=index===0 ? ctx : buffer!;
    const joins=diagonalJoins(mask,valid);
    const image=target.createImageData(SIZE,SIZE);
    for(let y=0;y<SIZE;y++) for(let x=0;x<SIZE;x++) {
      const u=(x+.5)/SIZE, v=(y+.5)/SIZE;
      const weight=remaining===FULL_MASK ? 1 : roadCoverage(remaining,u,v);
      const density=weight ? roadCoverage(mask,u,v)/weight : 0;
      const jitter=noise[y*SIZE+x];
      let opacity=smooth(.5+(density-BLEND_CENTER+jitter)/width);
      for(const corner of joins) {
        const distanceSquared=(u-corner.x)**2+(v-corner.y)**2;
        const bridge=smooth(1-4*distanceSquared);
        opacity=Math.max(opacity,smooth((density+.1*bridge-.35)/.24)*smooth(2-2*distanceSquared));
      }
      let i=x, j=y;
      for(let turn=0;turn<rotation;turn++) [i,j]=[SIZE-1-j,i];
      image.data[(j*SIZE+i)*4+3]=255*opacity;
    }
    target.putImageData(image,0,0);
    target.globalCompositeOperation='source-in';
    target.drawImage(source,0,0,SIZE,SIZE);
    ctx.globalCompositeOperation='destination-over';
    if(index>0) ctx.drawImage(target.canvas,0,0);
    remaining &= ~mask;
  }
  ctx.restore();
  texture.refresh();
  return key;
}

/** 양쪽 지면이 실제로 만나는 모서리에서만 재질을 섞는다. 대각선 이웃은 접점 하나를 공유한다. */
function connectedSlope(surface:SurfaceRecord,cell:SurfacePosition,neighbor:SurfacePosition,dx:number,dy:number) {
  if(!surface.terrainRelief?.smoothSteps)return false;
  for(const sign of [-1,1]){
    const x=(dx||sign)/2, y=(dy||sign)/2;
    if(readRoadSurfaceVertexHeight(cell,x,y,surface)!==readRoadSurfaceVertexHeight(neighbor,x-dx,y-dy,surface))return false;
  }
  return true;
}

/** 평지와 이어진 경사면은 실제 표시 텍스처로 혼합한다. */
export function fieldTransition(
  scene:Phaser.Scene, surface:SurfaceRecord, cell:SurfacePosition, rotation:number,
  textureAt:(position:SurfacePosition,kind:string)=>string,
  width=BLEND_WIDTH,
) {
  if (findSurfaceStair(cell,surface)) return;
  const height=readSurfaceHeight(cell,surface);
  const masks=new Map<string,Layer>();
  let valid=0;
  for(let y=-1;y<=1;y++) for(let x=-1;x<=1;x++) {
    const p={column:cell.column+x,row:cell.row+y};
    if (p.column<0 || p.row<0 || p.column>=surface.columns || p.row>=surface.rows) continue;
    if (findSurfaceStair(p,surface)) continue;
    const difference=Math.abs(readSurfaceHeight(p,surface)-height);
    if (difference>1 || (difference===1 && !connectedSlope(surface,cell,p,x,y))) continue;
    const code=surface.terrainRows?.[p.row]?.[p.column];
    const kind=code && surface.terrainCodes?.[code];
    if(!kind)continue;
    const key=textureAt(p,kind);
    const layer=masks.get(key)??{kind,key,mask:0};
    layer.mask |= bit(x,y);
    masks.set(key,layer);
    valid |= bit(x,y);
  }
  if(masks.size<2 || !(valid & bit(0,0))) return;
  // 인접 칸에서도 같은 순서로 합성해야 세 재질이 만나는 모서리가 이어진다.
  const layers=[...masks.values()].sort((a,b)=>a.kind.localeCompare(b.kind)||a.key.localeCompare(b.key));
  const phase=(cell.column&1)+2*(cell.row&1);
  const boundary=valid & ~layers.find(layer=>layer.mask & bit(0,0))!.mask;
  return {
    ground:compose(scene,layers,valid,phase,(rotation%4+4)%4,width),
    blends(dx:number,dy:number) {
      const offset=rotateSurfacePosition({column:dx,row:dy},-rotation);
      return Boolean(boundary & bit(offset.column,offset.row));
    }
  };
}
