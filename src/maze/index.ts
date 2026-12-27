import {scheduleFrame, cancelFrame} from './adapters/browser.js';
const CUE = {
  appear: 'appear', face: 'face', motion: 'motion',
  moveVisual: 'moveVisual', disappear: 'disappear', camera: 'camera',
} as const;
const DEFAULT_DIRECTION = 'right';
const IDLE_CLIP = 'idle';
const WALK_CLIP = 'walk';

type Point = [number, number];
type Facing = 'left' | 'right';
type Cue = {durationMs?:number} & (
  | {op:'appear'; actor:string; anchor:string; direction?:Facing}
  | {op:'face'; actor:string; direction:Facing}
  | {op:'motion'; actor:string; clip:string}
  | {op:'moveVisual'; actor:string; path:string}
  | {op:'disappear'; actor:string}
  | {op:'camera'; focus:string}
);
/** 같은 좌표계로 정의한 카메라·기준점·경로와 완료 명령 이력 및 현재 연출 명령. */
export interface MazeStage {
  camera:Point;
  anchors:Record<string,Point>;
  paths:Record<string,Point[]>;
  history:Cue[];
  current:Cue|null;
}
/** 미로 배우 한 명의 표시 위치와 방향, 재생 클립 및 불투명도(0~1). */
export interface MazeActor {
  name:string;
  position:Point;
  direction:Facing;
  clip:string;
  opacity:number;
}

function interpolate(from:Point, to:Point, progress:number):Point {
  return [from[0]+(to[0]-from[0])*progress, from[1]+(to[1]-from[1])*progress];
}

// 완료한 명령은 최종 자세만 복원한다. 현재 명령의 시간만 밀리초로 전달한다.
/** 완료 명령을 복원하고 현재 명령의 경과 시간(ms)으로 배우와 카메라, 완료 여부를 계산한다. 기준점·배우·경로 누락 시 실패한다. */
export function sampleMazeStage(stage:MazeStage, elapsedMs:number) {
  const actors = new Map<string,MazeActor>();
  let camera = stage.camera;
  function apply(cue:Cue, progress:number) {
    if (cue.op === CUE.camera || cue.op === CUE.appear) {
      const anchorId = cue.op === CUE.camera ? cue.focus : cue.anchor;
      const anchor = stage.anchors[anchorId];
      if (!anchor) throw Error('미로 연출 기준점 누락');
      if (cue.op === CUE.camera) camera = interpolate(camera,anchor,progress);
      else actors.set(cue.actor,{name:cue.actor,position:anchor,direction:cue.direction ?? DEFAULT_DIRECTION,clip:IDLE_CLIP,opacity:progress});
      return;
    }
    const actor = actors.get(cue.actor);
    if (!actor) throw Error('미로 배우 등장 누락 '+cue.actor);
    switch (cue.op) {
      case CUE.face: actor.direction=cue.direction; break;
      case CUE.motion: actor.clip=progress<1 ? cue.clip : IDLE_CLIP; break;
      case CUE.disappear:
        if (progress===1) actors.delete(cue.actor);
        else actor.opacity=1-progress;
        break;
      case CUE.moveVisual: {
        const path=stage.paths[cue.path];
        if (!path?.length) throw Error('미로 경로 누락 '+cue.path);
        const distance=progress*path.length;
        const index=Math.min(Math.floor(distance),path.length-1);
        actor.position=interpolate(index ? path[index-1] : actor.position,path[index],distance-index);
        actor.clip=progress<1 ? WALK_CLIP : IDLE_CLIP;
        break;
      }
    }
  }
  for (const cue of stage.history) apply(cue,1);
  const duration=stage.current?.durationMs??500;
  const progress=duration>0 ? Math.max(0,Math.min(1,elapsedMs/duration)) : 1;
  if (stage.current) apply(stage.current,progress);
  return {actors:[...actors.values()],camera,done:!stage.current || progress===1};
}

// 대사 대기 중에는 완료를 보내지 않는다. 화면을 떠날 때 반환된 취소 함수를 호출한다.
/** 화면 갱신마다 연출을 그린다. 현재 명령이 끝날 때만 완료 콜백을 호출하며 화면을 떠날 때 쓸 취소 함수를 반환한다. */
export function playMazeStage(stage:MazeStage, draw:(frame:ReturnType<typeof sampleMazeStage>)=>void, complete:()=>void) {
  let start:number|undefined;
  let handle:number;
  function tick(now:number) {
    start??=now;
    const frame=sampleMazeStage(stage,now-start);
    draw(frame);
    if (!frame.done) handle=scheduleFrame(tick);
    else if (stage.current) complete();
  }
  handle=scheduleFrame(tick);
  return ()=>cancelFrame(handle);
}
