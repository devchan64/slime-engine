// 월드 좌표로 한 번 만든 지면 선과 고정 타일 이미지, 그림자에만 적용한다.
// 장면 객체의 visible을 변경하지 않아 카메라별 필터와 별도 렌더 패스를 보존한다.
export function cacheStaticGraphicBounds(graphic, points) {
  if (typeof graphic.willRender !== 'function') return graphic;
  const left = Math.min(...points.map(point => point.x));
  const right = Math.max(...points.map(point => point.x));
  const top = Math.min(...points.map(point => point.y));
  const bottom = Math.max(...points.map(point => point.y));
  const original = graphic.willRender;
  graphic.willRender = function(camera) {
    if (!original.call(this, camera)) return false;
    const view = camera.worldView;
    if (!view || camera.rotation || this.parentContainer) return true;
    // 카메라 반올림과 한 픽셀 두께의 경계선을 포함한다.
    const margin = 2 / camera.zoom;
    return right >= view.left - margin && left <= view.right + margin &&
      bottom >= view.top - margin && top <= view.bottom + margin;
  };
  return graphic;
}
