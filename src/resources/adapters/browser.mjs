/** 중단 신호를 감시하며 브라우저 이미지를 비동기로 불러온다. */
export function loadBrowserResourceImage(currentResourceUrl,currentAbortSignal){
 return new Promise((resolveLoadedImage,rejectImageLoad)=>{
  const currentResourceImage=new Image();
  const releaseImageListeners=()=>{currentResourceImage.onload=null;currentResourceImage.onerror=null;currentAbortSignal.removeEventListener('abort',abortImageLoad);};
  const abortImageLoad=()=>{releaseImageListeners();currentResourceImage.src='';rejectImageLoad(currentAbortSignal.reason??new Error('맵 리소스 로딩 취소'));};
  currentResourceImage.onload=()=>{releaseImageListeners();resolveLoadedImage(currentResourceImage);};
  currentResourceImage.onerror=()=>{releaseImageListeners();rejectImageLoad(Error('맵 리소스 로드 실패: '+currentResourceUrl));};
  currentAbortSignal.addEventListener('abort',abortImageLoad,{once:true});
  if(currentAbortSignal.aborted){abortImageLoad();return;}
  currentResourceImage.crossOrigin='anonymous';
  currentResourceImage.src=currentResourceUrl;
 });
}
