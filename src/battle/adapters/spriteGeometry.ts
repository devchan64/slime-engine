import type {SpriteHitGeometry} from '../actionTimeline.js';
import type {CellAnimation} from '../../animation/cellAnimation.js';
const SAMPLE_STEP=2, ALPHA_THRESHOLD=48;
/** 전투 시트에서 기준점과 타격 위치를 계산할 프레임 기하 정보를 읽는다. */
export function readBattleSpriteGeometry(source:HTMLImageElement,animation:CellAnimation):Map<string,SpriteHitGeometry>{
    const currentReadCanvas=document.createElement('canvas');currentReadCanvas.width=source.width;currentReadCanvas.height=source.height;
    const currentReadContext=currentReadCanvas.getContext('2d',{willReadFrequently:true});if(!currentReadContext)throw Error('스프라이트 피격점 분석 캔버스 생성 실패');
    currentReadContext.drawImage(source,0,0);
    const currentPixelData=currentReadContext.getImageData(0,0,currentReadCanvas.width,currentReadCanvas.height).data;
    const currentFrameGeometries=new Map<string,SpriteHitGeometry>();
    for(const currentFrameRecord of animation.data.frames){
      const currentFrameRect=currentFrameRecord.rect;
      let currentMinimumX=currentFrameRect.width,currentMaximumX=0,currentMinimumY=currentFrameRect.height,currentMaximumY=0;
      let currentOpaquePointCount=0;
      for(let currentPixelY=0;currentPixelY<currentFrameRect.height;currentPixelY+=SAMPLE_STEP)for(let currentPixelX=0;currentPixelX<currentFrameRect.width;currentPixelX+=SAMPLE_STEP){
        if(currentPixelData[((currentFrameRect.y+currentPixelY)*currentReadCanvas.width+currentFrameRect.x+currentPixelX)*4+3]<ALPHA_THRESHOLD)continue;
        currentMinimumX=Math.min(currentMinimumX,currentPixelX);currentMaximumX=Math.max(currentMaximumX,currentPixelX);currentMinimumY=Math.min(currentMinimumY,currentPixelY);currentMaximumY=Math.max(currentMaximumY,currentPixelY);currentOpaquePointCount++;
      }
      if(!currentOpaquePointCount)throw Error('피격점을 지정할 불투명 영역이 없습니다: '+currentFrameRecord.frameId);
      const currentBodyCenterX=(currentMinimumX+currentMaximumX)/2,currentBodyCenterY=(currentMinimumY+currentMaximumY)/2;
      let currentHitPoint={x:currentBodyCenterX,y:currentBodyCenterY};
      let currentNearestDistance=Infinity;
      // 픽셀별 객체 배열을 만들지 않고 두 번째 순회에서 몸체 중심에 가장 가까운 픽셀을 찾는다.
      for(let currentPixelY=currentMinimumY;currentPixelY<=currentMaximumY;currentPixelY+=SAMPLE_STEP)
        for(let currentPixelX=currentMinimumX;currentPixelX<=currentMaximumX;currentPixelX+=SAMPLE_STEP){
          if(currentPixelData[((currentFrameRect.y+currentPixelY)*currentReadCanvas.width+currentFrameRect.x+currentPixelX)*4+3]<ALPHA_THRESHOLD)continue;
          const currentCandidateDistance=(currentPixelX-currentBodyCenterX)**2+(currentPixelY-currentBodyCenterY)**2;
          if(currentCandidateDistance<currentNearestDistance){currentNearestDistance=currentCandidateDistance;currentHitPoint={x:currentPixelX,y:currentPixelY};}
        }

      currentFrameGeometries.set(`cell:${animation.data.animationId}@${animation.data.version}:${currentFrameRecord.frameId}`,{anchorX:currentFrameRecord.anchor.x,anchorY:currentFrameRecord.anchor.y,hitX:currentHitPoint.x,hitY:currentHitPoint.y,minimumX:currentMinimumX,maximumX:currentMaximumX,minimumY:currentMinimumY,width:currentMaximumX-currentMinimumX+1,height:currentMaximumY-currentMinimumY+1});
    }
    return currentFrameGeometries;
}
