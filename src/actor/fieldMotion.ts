import {sampleGroundSegment, resumeWalkingPhase, calculateTileMovementProgress} from './movementTransition.js';
import {screenFacing, type WorldFacing} from './facing.js';
import type {SurfacePosition as Position} from '@slime/engine/surface';
type Point = {x:number;y:number;depth:number};
export type FieldActor = {id:string;cell:Position;point:Point;serverWorldFacing?:WorldFacing};
type Track = FieldActor & {movementPathPoints:Point[];segmentWorldFacings:(WorldFacing|undefined)[];started:number;animationStartedAt:number};

/** 서버 확정 인접 이동만 보간한다. 논리 좌표와 이동 판정은 변경하지 않는다. */
export class FieldMotion {
  constructor(private readonly segmentDuration:number, private readonly cycleDuration:number) {
    if (![segmentDuration, cycleDuration].every(value => Number.isFinite(value) && value > 0))
      throw new Error('이동 구간과 걷기 주기는 양수여야 합니다.');
  }
  private space='';
  private tracks=new Map<string,Track>();
  clear() { this.space='';this.tracks.clear(); }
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
      next.set(actor.id,{...actor,cell:{...actor.cell},point:{...actor.point},movementPathPoints,segmentWorldFacings,started:currentMovementStart,animationStartedAt:currentMotionTrack?.animationStartedAt ?? (adjacent ? resumeWalkingPhase(now, old.started, old.animationStartedAt, old.movementPathPoints.length - 1, this.segmentDuration, this.cycleDuration) : now)});
    }
    this.tracks=next;
  }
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
  movementElapsedMilliseconds(actorStableIdentifier:string,currentRenderTime:number):number|undefined {
    if(!this.isMovementActive(actorStableIdentifier,currentRenderTime))return undefined;
    return Math.max(0,currentRenderTime-this.tracks.get(actorStableIdentifier)!.animationStartedAt);
  }
  isMovementActive(actorStableIdentifier:string,currentRenderTime:number):boolean {
    const currentMotionTrack=this.tracks.get(actorStableIdentifier);
    if(!currentMotionTrack)return false;
    return currentRenderTime < currentMotionTrack.started + (currentMotionTrack.movementPathPoints.length-1)*this.segmentDuration;
  }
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
    const currentSegmentProgress=calculateTileMovementProgress(elapsedSegmentCount-currentSegmentIndex);
    return sampleGroundSegment(segmentStartPoint,segmentTargetPoint,currentSegmentProgress);
  }
}
