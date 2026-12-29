// 그래픽 도구는 타원 내부의 알파 보간을 지원하지 않아 같은 중심의 타원으로 근사한다.
const SHADOW_STEPS = 16;
const ELLIPSE_SEGMENTS = 24;

/** 정규화한 반지름 0~1에서 양 끝 기울기가 0인 감쇠 곡선이다. */
export const CONTACT_SHADOW_STOPS = Object.freeze(Array.from({length:SHADOW_STEPS+1},(_,index)=>{
  const radius=index/SHADOW_STEPS;
  return Object.freeze({radius,opacity:(1-radius)**2*(1+2*radius)});
}));

/** 폭과 높이는 지면 투영 후 픽셀 지름이다. 공유 그래픽의 기존 도형은 지우지 않는다. */
export function drawContactGradient(graphics,point,color,width,height,opacity){
  if (!(width>0 && height>0 && opacity>0)) return;
  const peak=Math.min(1,opacity);
  let previous=0;
  for(let index=SHADOW_STEPS;index>0;index--){
    const target=peak*CONTACT_SHADOW_STOPS[index-1].opacity;
    // 앞서 그린 외곽 위에 덧칠했을 때 목표 알파가 되도록 역산한다.
    const alpha=(target-previous)/(1-previous);
    const radius=CONTACT_SHADOW_STOPS[index].radius;
    graphics.fillStyle(color,alpha);
    graphics.fillEllipse(point.x,point.y,width*radius,height*radius,ELLIPSE_SEGMENTS);
    previous=target;
  }
}

/** 기존 바깥·안쪽 타원의 합성 농도를 중심에 보존한다. */
export function drawFieldContactGradient(graphics,point,metrics,color=metrics.color,sizeScale=1,alphaScale=1){
  const {outer,core}=metrics;
  const peak=1-(1-Math.min(1,outer.alpha*alphaScale))*(1-Math.min(1,core.alpha*alphaScale));
  drawContactGradient(graphics,point,color,outer.width*sizeScale,outer.height*sizeScale,peak);
}
