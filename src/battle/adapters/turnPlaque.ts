// 전장과 행동 순서표는 동일한 고해상도 숫자 그림을 사용한다.
const plaques = new Map<string, { canvas: HTMLCanvasElement; url: string; width: number }>();
/** 턴 표식의 표시 높이(px). */
export const PLAQUE_HEIGHT = 18;
/** 턴 표식 텍스처를 그릴 때 적용하는 해상도 배율. */
export const PLAQUE_RESOLUTION = 3;

/** 지정 위치에 턴 순서를 나타낼 표식을 만든다. */
export function turnPlaque(rank: number, selected: boolean) {
  const key = `battle-rank-${rank}-${selected}`;
  let plaque = plaques.get(key);
  if (!plaque) {
    const width = 17 + 8 * (String(rank).length - 1);
    const canvas = document.createElement("canvas");
    canvas.width = width * PLAQUE_RESOLUTION;
    canvas.height = PLAQUE_HEIGHT * PLAQUE_RESOLUTION;
    const ctx = canvas.getContext("2d")!;
    ctx.scale(PLAQUE_RESOLUTION, PLAQUE_RESOLUTION);
    ctx.beginPath();
    ctx.moveTo(3, 0.75);
    ctx.lineTo(width - 3, 0.75);
    ctx.lineTo(width - 0.75, 3);
    ctx.lineTo(width - 0.75, PLAQUE_HEIGHT - 3);
    ctx.lineTo(width - 3, PLAQUE_HEIGHT - 0.75);
    ctx.lineTo(3, PLAQUE_HEIGHT - 0.75);
    ctx.lineTo(0.75, PLAQUE_HEIGHT - 3);
    ctx.lineTo(0.75, 3);
    ctx.closePath();
    ctx.fillStyle = "#253132";
    ctx.fill();
    ctx.strokeStyle = selected ? "#f2d18b" : "#848879";
    ctx.lineWidth = selected ? 1.5 : 0.8;
    ctx.stroke();
    ctx.fillStyle = "#fff1d7";
    ctx.font = "bold 13px Georgia, serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(String(rank), width / 2, PLAQUE_HEIGHT / 2 + 0.5);
    plaque = { canvas, url: canvas.toDataURL(), width };
    plaques.set(key, plaque);
  }
  return { key, ...plaque };
}
