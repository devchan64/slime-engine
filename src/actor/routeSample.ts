/** 경과 시간과 전체 길이는 ms다. 도착 시 다음 칸은 없고 보행 시간은 0으로 돌아간다. */
export function sampleActorRoute<T>(origin:T,route:readonly T[],elapsed:number,durationMs:number){
  const fractionDone=Math.min(1,Math.max(0,elapsed/durationMs));
  const cursor=fractionDone*route.length;
  const index=Math.floor(cursor);
  return {cell:index?route[index-1]:origin,to:route[index] as T|undefined,progress:cursor-index,
    moving:fractionDone<1,frameMs:fractionDone<1?elapsed:0};
}
