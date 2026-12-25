/** 정점 배열을 제자리에서 평행 이동해 좌상단을 정수 픽셀에 맞춘다. 크기와 UV는 유지한다. */
export function alignSpriteVertices(
  vertices: [unknown, number, number, number, number, number, number, number, number, ...unknown[]],
) {
  // 좌우 반전된 프레임도 화면 왼쪽 위를 기준으로 평행 이동해 크기와 UV를 보존한다.
  const projectedLeftEdge = Math.min(vertices[1], vertices[5]);
  const projectedTopEdge = Math.min(vertices[2], vertices[6]);
  const horizontalPixelShift = Math.round(projectedLeftEdge) - projectedLeftEdge;
  const verticalPixelShift = Math.round(projectedTopEdge) - projectedTopEdge;
  vertices[1] += horizontalPixelShift;
  vertices[2] += verticalPixelShift;
  vertices[3] += horizontalPixelShift;
  vertices[4] += verticalPixelShift;
  vertices[5] += horizontalPixelShift;
  vertices[6] += verticalPixelShift;
  vertices[7] += horizontalPixelShift;
  vertices[8] += verticalPixelShift;
}
