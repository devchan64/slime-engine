import {FIELD_HEIGHT_CHANGE_STYLE} from '../core/render-constants.mjs';

const SHADE = {color:0x302932,width:3,alpha:.16};
const LIP = {color:0x39313a,width:1.1,alpha:.51};
const LIGHT = {color:0xfff3d9,width:1,alpha:.38};
const SAMPLES = 8;

/** 양 끝은 이웃 면과 공유한다. 셀과 방향으로 굴곡을 고정해 확대와 다시 그리기에도 같은 형태를 유지한다. */
export function buildRimStrokes(borders,cell,metrics){
 return borders.flatMap(({points,drop,side})=>{
  if(drop<=1)return [{points,style:FIELD_HEIGHT_CHANGE_STYLE}];
  const [start,end]=points;
  const phase=cell.column*2.39+cell.row*4.17+side*1.71;
  const inset=Math.min(metrics.tileHeight*.095,drop*metrics.elevationHeight*.13);
  // 투영된 꼭짓점은 시계 방향이다. 오른쪽으로 향하는 변은 아래쪽이 윗면 안쪽이다.
  const direction=Math.sign(end.x-start.x);
  const rim=[start];
  for(let index=1;index<SAMPLES;index++){
   const t=index/SAMPLES;
   const relief=.64+.23*Math.sin(phase+7*t)+.13*Math.cos(phase*3+17*t);
   rim.push({
    x:start.x+(end.x-start.x)*t,
    y:start.y+(end.y-start.y)*t+direction*inset*Math.sin(Math.PI*t)*relief,
   });
  }
  rim.push(end);
  const light=rim.slice(2,6).map(({x,y})=>({x,y:y+direction*inset*.4}));
  return [{points:rim,style:SHADE},{points:rim,style:LIP},{points:light,style:LIGHT}];
 });
}
