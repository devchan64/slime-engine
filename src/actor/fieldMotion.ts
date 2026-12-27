import {sampleWalkingContact, resumeWalkingPhase, sampleGroundSegment, walkingProgress, walkingStops} from './movementTransition.js';
import {screenFacing, type WorldFacing} from './facing.js';
import type {SurfacePosition as Position} from '@slime/engine/surface';
type Point = {x:number;y:number;depth:number};
/** 안정적인 개체 ID와 서버 확정 셀, 투영된 발 위치 및 깊이. */
export type FieldActor = {id:string;cell:Position;point:Point;serverWorldFacing?:WorldFacing};
type Track = FieldActor & {startsAtTurn:boolean;stops:boolean[];movementPathPoints:Point[];segmentWorldFacings:(WorldFacing|undefined)[];started:number;animationStartedAt:number};

/** 서버 확정 인접 이동만 보간한다. 논리 좌표와 이동 판정은 변경하지 않는다. */
export class FieldMotion {
  private readonly framesPerTile: number;
  /** 구간 시간(ms)과 선택적 걷기 FPS를 받는다. 이전 숫자형 주기 인자는 무시한다. */
  constructor(private readonly segmentDuration:number, options?:number | {walkingFps:number}) {
    if (!Number.isFinite(segmentDuration) || segmentDuration <= 0)
      throw new Error('한 칸 이동 시간은 유한한 양수여야 합니다.');
    this.framesPerTile = typeof options === 'object' ? segmentDuration * options.walkingFps / 1000 : 0;
  }
  private space='';
  private tracks=new Map<string,Track>();
  /** 공간 식별자와 모든 이동 경로를 지운다. */
  clear() { this.space='';this.tracks.clear(); }
  /** 현재 시각(ms)에 확정된 개체 목록으로 경로를 교체한다. 공간이 바뀌면 보간 이력을 버린다. */
  sync(space:string,actors:FieldActor[],now:number) {
    if(space!==this.space){this.clear();this.space=space;}
    const next=new Map<string,Track>();
    for(const actor of actors){
      if(actor.serverWorldFacing !== undefined)screenFacing(actor.serverWorldFacing,0);
      const old=this.tracks.get(actor.id);
      if(old && old.cell.column===actor.cell.column && old.cell.row===actor.cell.row
          && old.point.x===actor.point.x && old.point.y===actor.point.y && old.point.depth===actor.point.depth){
        next.set(actor.id,{...old,serverWorldFacing:actor.serverWorldFacing ?? old.serverWorldFacing});continue;
      }
      const adjacent=old && Math.abs(old.cell.column-actor.cell.column)+Math.abs(old.cell.row-actor.cell.row)===1;
      const currentMotionTrack=adjacent && this.isMovementActive(actor.id,now) ? old : undefined;
      const completedSegmentCount=currentMotionTrack ? Math.floor(Math.max(0,now-currentMotionTrack.started)/this.segmentDuration) : 0;
      const currentMovementStart=currentMotionTrack ? currentMotionTrack.started+completedSegmentCount*this.segmentDuration : now;
      const movementPathPoints=currentMotionTrack ? currentMotionTrack.movementPathPoints.slice(completedSegmentCount)
        : adjacent ? [{...old.point}] : [];
      const segmentWorldFacings=currentMotionTrack ? currentMotionTrack.segmentWorldFacings.slice(completedSegmentCount) : [];
      if(adjacent)segmentWorldFacings.push(actor.serverWorldFacing);
      movementPathPoints.push({...actor.point});
      const stops = walkingStops(movementPathPoints, currentMotionTrack?.stops.slice(completedSegmentCount) ?? [],
        (now - currentMovementStart) / this.segmentDuration, this.framesPerTile);
      // 완료 구간을 잘라낸 뒤에도 회전 직후의 첫 자세를 유지한다.
      const startsAtTurn = currentMotionTrack !== undefined &&
        (completedSegmentCount > 0 ? currentMotionTrack.stops[completedSegmentCount] : currentMotionTrack.startsAtTurn);
      const animationStartedAt = currentMotionTrack?.animationStartedAt ?? (adjacent
        ? resumeWalkingPhase(now, old.started, old.animationStartedAt, old.movementPathPoints.length - 1, this.segmentDuration)
        : now);
      next.set(actor.id,{...actor,cell:{...actor.cell},point:{...actor.point},movementPathPoints,
        segmentWorldFacings,stops,startsAtTurn,started:currentMovementStart,animationStartedAt});
    }
    this.tracks=next;
  }
  /** 렌더 시각(ms)에 진행 중인 구간의 논리 방향을 반환한다. 구간이나 방향 정보가 없으면 undefined다. */
  currentWorldFacing(actorStableIdentifier:string,currentRenderTime:number):WorldFacing|undefined {
    const currentMotionTrack=this.tracks.get(actorStableIdentifier);
    if(!currentMotionTrack)return undefined;
    const currentSegmentIndex=Math.floor(Math.max(0,currentRenderTime-currentMotionTrack.started)/this.segmentDuration);
    return currentMotionTrack.segmentWorldFacings[currentSegmentIndex];
  }
  /** 이동이 종료된 필드 개체의 서버 확정 방향을 반환한다. */
  settledWorldFacing(actorStableIdentifier:string,currentRenderTime:number):WorldFacing|undefined {
    if(this.isMovementActive(actorStableIdentifier,currentRenderTime))return undefined;
    return this.tracks.get(actorStableIdentifier)?.serverWorldFacing;
  }
  /** 화면 표시 전용 발 보정값이다. 경로와 충돌 좌표는 유지한다. */
  walkingContact(id: string, now: number) {
    const track = this.tracks.get(id);
    if (!track) return;
    return sampleWalkingContact(track.movementPathPoints, track.stops,
      (now - track.started) / this.segmentDuration, this.framesPerTile, track.startsAtTurn);
  }
  /** 정지 시간을 제외하고 누적 이동한 밀리초를 구한다. 이동 중이 아니면 undefined다. */
  movementElapsedMilliseconds(actorStableIdentifier:string,currentRenderTime:number):number|undefined {
    if(!this.isMovementActive(actorStableIdentifier,currentRenderTime))return undefined;
    return Math.max(0,currentRenderTime-this.tracks.get(actorStableIdentifier)!.animationStartedAt);
  }
  /** 정지 시간을 제외한 누적 이동 시간(ms). 시트별 주기는 CellAnimation에서 적용한다. */
  totalWalkingMilliseconds(id: string, now: number): number | undefined {
    return this.movementElapsedMilliseconds(id, now);
  }
  /** 현재 시각(ms)에 해당 개체의 경로에 남은 이동 구간이 있는지 판정한다. */
  isMovementActive(actorStableIdentifier:string,currentRenderTime:number):boolean {
    const currentMotionTrack=this.tracks.get(actorStableIdentifier);
    if(!currentMotionTrack)return false;
    return currentRenderTime < currentMotionTrack.started + (currentMotionTrack.movementPathPoints.length-1)*this.segmentDuration;
  }
  /** 확정점에 더할 보간 변위와 깊이 차이를 반환한다. 추적하지 않는 ID는 모두 0이다. */
  offset(id:string,now:number):Point {
    const track=this.tracks.get(id);
    if(!track)return {x:0,y:0,depth:0};
    const at=this.sample(track,now);
    return {x:at.x-track.point.x,y:at.y-track.point.y,depth:at.depth-track.point.depth};
  }
  private sample(track:Track,now:number):Point {
    const elapsedSegmentCount=Math.max(0,now-track.started)/this.segmentDuration;
    const currentSegmentIndex=Math.min(Math.floor(elapsedSegmentCount),track.movementPathPoints.length-1);
    const segmentStartPoint=track.movementPathPoints[currentSegmentIndex];
    const segmentTargetPoint=track.movementPathPoints[Math.min(currentSegmentIndex+1,track.movementPathPoints.length-1)];
    const currentSegmentProgress=walkingProgress(elapsedSegmentCount-currentSegmentIndex, track.stops, currentSegmentIndex, this.framesPerTile);
    return sampleGroundSegment(segmentStartPoint,segmentTargetPoint,currentSegmentProgress);
  }
}
