export type BattleNameLabel = {
  x: number;
  displayWidth: number;
  visible: boolean;
  alpha: number;
  setX: (horizontalWorldPosition: number) => unknown;
};

// 매 프레임 발 위치에 놓인 이름표 둘이 가까울 때만 부족한 거리를 나눈다.
export function separateBattleLabels(
  firstActorLabel: BattleNameLabel | null, secondActorLabel: BattleNameLabel | null,
  cameraWorldLeft: number, cameraWorldWidth: number, canvasClientWidth: number, gapCssPixels: number,
) {
  if (!firstActorLabel?.visible || !secondActorLabel?.visible ||
      !(firstActorLabel.alpha > 0 && secondActorLabel.alpha > 0) ||
      !(canvasClientWidth > 0 && cameraWorldWidth > 0) ||
      !(firstActorLabel.displayWidth > 0 && secondActorLabel.displayWidth > 0) ||
      firstActorLabel.x === secondActorLabel.x) return;
  const leftActorLabel = firstActorLabel.x < secondActorLabel.x ? firstActorLabel : secondActorLabel;
  const rightActorLabel = leftActorLabel === firstActorLabel ? secondActorLabel : firstActorLabel;
  const minimumWorldGap = gapCssPixels * cameraWorldWidth / canvasClientWidth;
  const requiredCenterDistance = (leftActorLabel.displayWidth + rightActorLabel.displayWidth) / 2 + minimumWorldGap;
  const missingCenterDistance = requiredCenterDistance - (rightActorLabel.x - leftActorLabel.x);
  if (!(missingCenterDistance > 0)) return;
  const minimumLeftCenter = cameraWorldLeft + leftActorLabel.displayWidth / 2;
  const maximumLeftCenter = cameraWorldLeft + cameraWorldWidth - rightActorLabel.displayWidth / 2 - requiredCenterDistance;
  if (!(minimumLeftCenter <= maximumLeftCenter)) return;
  const adjustedLeftCenter = Math.max(minimumLeftCenter, Math.min(maximumLeftCenter, leftActorLabel.x - missingCenterDistance / 2));
  leftActorLabel.setX(adjustedLeftCenter);
  rightActorLabel.setX(adjustedLeftCenter + requiredCenterDistance);
}
