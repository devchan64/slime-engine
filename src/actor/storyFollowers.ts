import type {SurfacePosition as Position} from '@slime/engine/surface';

const NEIGHBORS = [[-1,0],[0,-1],[1,0],[0,1]];
const cellKey = ({column,row}:Position) => column + ',' + row;

export type Formation = {leader:Position; cells:Map<string,Position>};

// 화면 전용 좌표다. 이동 전 선두의 칸을 우선하고, 막힌 경우 가까운 빈칸을 찾는다.
// 같은 상태가 반복 수신되면 편성을 유지하고, 공간이 모자라면 뒤쪽 동행자를 숨긴다.
export function followParty(leader:Position, ids:string[], occupied:Position[],
  canStep:(from:Position,to:Position)=>boolean, previous?:Formation):Formation {
  const cells = new Map<string,Position>();
  const taken = new Set(occupied.map(cellKey));
  const queue = [{cell:leader, distance:0}];
  const seen = new Set([cellKey(leader)]);
  for (const {cell:from, distance} of queue) {
    if (distance >= ids.length) break;
    for (const [dx,dy] of NEIGHBORS) {
      const to = {column:from.column+dx,row:from.row+dy};
      const key = cellKey(to);
      if (seen.has(key) || taken.has(key) || !canStep(from,to)) continue;
      seen.add(key);
      queue.push({cell:to,distance:distance+1});
    }
  }
  const available = queue.slice(1).map(entry=>entry.cell);
  const moved = previous && cellKey(previous.leader) !== cellKey(leader);
  let trail = previous?.leader;
  for (const id of ids) {
    const last = previous?.cells.get(id);
    const preferred = moved ? trail : last;
    trail = last;
    if (!available.length) break;
    const index = preferred && seen.has(cellKey(preferred))
      ? available.findIndex(cell=>cellKey(cell)===cellKey(preferred)) : -1;
    cells.set(id,available.splice(Math.max(0,index),1)[0]);
  }
  return {leader,cells};
}

type Foot = {x:number; y:number};
type FollowerFoot = Foot & {id:string};

// 이동 보간이 끝난 화면 좌표에서만 간격을 벌린다. 선두의 발과 실제 이동 칸은 고정한다.
// 방향 전환으로 두 후보가 비슷해지면 직전 쪽을 유지해 좌우 떨림을 줄인다.
export function spreadFollowers(leader:Foot, followers:FollowerFoot[], height:number,
  prior:ReadonlyMap<string,number>) {
  const shifts = new Map<string,number>();
  const placed = [leader];
  const gap = height * 0.39;
  for (const foot of followers) {
    const nearby = placed.filter(other=>Math.abs(other.y-foot.y)<height);
    const candidates = [foot.x,...nearby.flatMap(other=>[other.x-gap,other.x+gap])];
    const previous = prior.get(foot.id) ?? 0;
    const score = (x:number)=>Math.abs(x-foot.x)+0.45*Math.abs(x-foot.x-previous);
    const free = candidates.filter(x=>nearby.every(other=>Math.abs(x-other.x)>=gap-1e-6));
    const x = free.sort((a,b)=>score(a)-score(b))[0] ?? foot.x;
    shifts.set(foot.id,x-foot.x);
    placed.push({x,y:foot.y});
  }
  return {shifts, bodies:placed.map(({x,y})=>({x,halfWidth:gap/2,top:y-height,bottom:y}))};
}
