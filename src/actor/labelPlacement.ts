export type Obstacle = {x:number; halfWidth:number; top:number; bottom:number};
type View = {left:number; right:number; top:number; bottom:number};
export function nearestFreeX(label:Obstacle, obstacles:readonly Obstacle[], view:View, gap:number, maxShift:number) {
    const {x, halfWidth, top, bottom} = label;
    const left=view.left+halfWidth, right=view.right-halfWidth;
    const row=obstacles.filter(box=>box.bottom+gap>top && box.top-gap<bottom).map(box=>{
      const distance=box.halfWidth+halfWidth+gap;
      return {start:box.x-distance,end:box.x+distance};
    });
    const candidates=[x];
    for (const interval of row) candidates.push(interval.start,interval.end);
    return candidates.sort((a,b)=>Math.abs(a-x)-Math.abs(b-x)).find(candidate=>
      candidate>=left && candidate<=right && Math.abs(candidate-x)<=maxShift &&
      row.every(interval=>candidate<=interval.start || candidate>=interval.end));
}
