import type Phaser from 'phaser';
// 맵 가장자리의 풍경만 남기고 원본 이미지의 종횡비를 유지한다.
const HORIZONTAL_MARGIN = 1.15;
const VERTICAL_MARGIN = 1.35;
const CENTER = 0.5;
// 지면과 같은 월드 좌표를 사용해 카메라 이동·줌에서도 풍경과 타일이 함께 움직인다.
/** 배경 이미지의 크기와 위치를 카메라 표시 영역에 맞춘다. */
export function fitBackdrop(image: Phaser.GameObjects.Image, camera: Phaser.Cameras.Scene2D.Camera,
  center: { x: number; y: number }, width: number, height: number, tint: number,
  playerFocusPoint?: {x:number;y:number}) {
  const scale = Math.max(width * HORIZONTAL_MARGIN / image.width, height * VERTICAL_MARGIN / image.height);
  image.setPosition(center.x, center.y).setScale(scale).setTint(tint);
  constrainBackdropCamera(image, camera, playerFocusPoint);
}

/** 배경 가장자리 밖이 노출되지 않도록 카메라 범위를 제한한다. */
export function constrainBackdropCamera(image: Phaser.GameObjects.Image, camera: Phaser.Cameras.Scene2D.Camera,
  playerFocusPoint?: {x:number;y:number}) {
  // 축소 시 배경보다 뷰포트가 커지면 양쪽 여백을 균등하게 배치한다.
  const width = Math.max(image.displayWidth, camera.width / camera.zoom);
  const height = Math.max(image.displayHeight, camera.height / camera.zoom);
  // 가장자리에서는 캐릭터를 중앙에 두는 데 필요한 쪽만 이동 범위를 늘린다.
  const horizontalViewRadius = camera.width / camera.zoom * CENTER;
  const verticalViewRadius = camera.height / camera.zoom * CENTER;
  const currentFocusPoint = playerFocusPoint ?? image;
  const leftCameraBoundary = Math.min(image.x - width * CENTER, currentFocusPoint.x - horizontalViewRadius);
  const topCameraBoundary = Math.min(image.y - height * CENTER, currentFocusPoint.y - verticalViewRadius);
  const rightCameraBoundary = Math.max(image.x + width * CENTER, currentFocusPoint.x + horizontalViewRadius);
  const bottomCameraBoundary = Math.max(image.y + height * CENTER, currentFocusPoint.y + verticalViewRadius);
  camera.setBounds(leftCameraBoundary, topCameraBoundary,
    rightCameraBoundary - leftCameraBoundary, bottomCameraBoundary - topCameraBoundary);
}
