type PresentationLayoutActor={side:'ally'|'enemy';minimumOffsetX:number;maximumOffsetX:number};
const PRESENTATION_EDGE_MARGIN_RATIO=0.08;
const PRESENTATION_SIDE_CENTER_RATIO={ally:1/3,enemy:2/3} as const;
/** 몸체의 실제 앵커 상대 경계를 사용하며 같은 진영 지원은 해당 화면 절반에 모은다. */
export function calculatePresentationActorLayout(currentViewportWidth:number,currentActorBounds:PresentationLayoutActor[],currentContactGap:number){
  if(!Number.isFinite(currentViewportWidth)||currentViewportWidth<=0||!Number.isFinite(currentContactGap)||currentContactGap<0||currentActorBounds.length<1||currentActorBounds.length>2)throw Error('전투 연출 배치 입력 오류');
  for(const currentActorBound of currentActorBounds)if(!['ally','enemy'].includes(currentActorBound.side)||!Number.isFinite(currentActorBound.minimumOffsetX)||!Number.isFinite(currentActorBound.maximumOffsetX)||currentActorBound.maximumOffsetX<=currentActorBound.minimumOffsetX)throw Error('전투 연출 몸체 경계 오류');
  const currentActorWidths=currentActorBounds.map(currentActorBound=>currentActorBound.maximumOffsetX-currentActorBound.minimumOffsetX);
  const currentSameSide=currentActorBounds.every(currentActorBound=>currentActorBound.side===currentActorBounds[0].side);
  const currentCenter=PRESENTATION_SIDE_CENTER_RATIO[currentActorBounds[0].side];
  const currentAvailableHalfWidth=currentViewportWidth*(currentSameSide?2*Math.min(currentCenter-PRESENTATION_EDGE_MARGIN_RATIO,1-PRESENTATION_EDGE_MARGIN_RATIO-currentCenter,Math.abs(0.5-currentCenter)):0.5-PRESENTATION_EDGE_MARGIN_RATIO);
  const currentCommonScale=Math.min(1,currentSameSide?currentAvailableHalfWidth/(currentActorWidths.reduce((currentTotalWidth,currentActorWidth)=>currentTotalWidth+currentActorWidth,0)+currentContactGap*(currentActorBounds.length-1)):
    currentAvailableHalfWidth/(Math.max(...currentActorWidths)+currentContactGap/2));
  const currentScaledGap=currentContactGap*currentCommonScale;
  if(currentSameSide){
    const currentGroupWidth=currentActorWidths.reduce((currentTotalWidth,currentActorWidth)=>currentTotalWidth+currentActorWidth,0)*currentCommonScale+currentScaledGap*(currentActorBounds.length-1);
    let currentBodyLeftEdge=currentViewportWidth*PRESENTATION_SIDE_CENTER_RATIO[currentActorBounds[0].side]-currentGroupWidth/2;
    return {scale:currentCommonScale,positions:currentActorBounds.map((currentActorBound,currentActorIndex)=>{
      const currentAnchorPosition=currentBodyLeftEdge-currentActorBound.minimumOffsetX*currentCommonScale;
      currentBodyLeftEdge+=currentActorWidths[currentActorIndex]*currentCommonScale+currentScaledGap;
      return currentAnchorPosition;
    })};
  }
  // 서로 다른 진영의 앵커는 양쪽 끝에서 같은 거리에 둔다.
  const anchorMargin=currentViewportWidth*PRESENTATION_SIDE_CENTER_RATIO.ally;
  // 체급마다 화면 전체를 축소하면 상대편과 높이 기준선의 관계도 바뀐다.
  // 대치 장면은 고정된 160px 기준 배율을 유지하고 시트 경계에 따라 재축소하지 않는다.
  return {scale:1,positions:currentActorBounds.map(actor=>actor.side==='ally'?anchorMargin:currentViewportWidth-anchorMargin)};
}

/** 원본 시선과 원하는 화면 시선이 다를 때만 반전한다. */
export function shouldMirrorPresentationActor(currentArtworkDirection:'down_left'|'down_right',currentFacesRight:boolean):boolean {
  return (currentArtworkDirection==='down_right')!==currentFacesRight;
}

/** 전투 화면과 검수 화면이 공유하는 배경 및 몸체 크기. */
export function calculateBattleViewport(width:number,height:number,maximumSize:number,heightRatio:number,groundRatio:number){
  if (![width,height,maximumSize,heightRatio,groundRatio].every(Number.isFinite) || width<=0 || height<=0 || maximumSize<=0) throw Error('전투 화면 크기 오류');
  // 초대형 160px(중형 80px의 2배)을 기준으로 모든 체급에 같은 배율을 적용한다.
  const backgroundHeight=height*0.6;
  const backgroundTop=(height-backgroundHeight)/2;
  return {baseHeight:backgroundHeight*heightRatio/2,ground:backgroundTop+backgroundHeight*groundRatio,backgroundHeight};
}
