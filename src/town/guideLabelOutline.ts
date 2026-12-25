const CORNER_SEGMENTS = 6;
const QUARTER_TURN = Math.PI / 2;

/**
 * 마을 출입구와 이동 안내판의 중심을 원점으로 한 시계 방향 외곽선을 반환한다.
 * 채우기와 테두리에 같은 점을 사용한다. 반지름은 짧은 변의 절반으로 제한한다.
 */
export function guideLabelOutline(width:number, height:number, radius:number) {
  if (![width,height,radius].every(Number.isFinite) || width<=0 || height<=0 || radius<=0) {
    throw new RangeError('안내판 크기와 모서리 반지름은 양수여야 합니다.');
  }
  // 반지름 5px일 때 원호와 현의 최대 거리는 0.05px 미만이다.
  const r = Math.min(radius, width/2, height/2);
  const dx = width/2-r;
  const dy = height/2-r;
  const points = [];
  const centers = [[dx,-dy],[dx,dy],[-dx,dy],[-dx,-dy]];
  for (const [corner,[x,y]] of centers.entries()) {
    for (let step=0; step<=CORNER_SEGMENTS; step++) {
      const angle = (corner-1+step/CORNER_SEGMENTS)*QUARTER_TURN;
      points.push({x:x+r*Math.cos(angle), y:y+r*Math.sin(angle)});
    }
  }
  return points;
}
