/** 맵에서 참조하는 리소스 키와 이미지 URL의 쌍. */
export type MapResourceRecord={key:string;url:string};
/** 중단 신호와 진행 알림 및 교체 가능한 이미지 로딩 함수. */
export type MapResourceLoadOptions={signal?:AbortSignal;
  /** 완료된 이미지 수와 전체 수를 전달받는다. */
  onProgress?:(currentLoadProgress:{completed:number;total:number})=>void;
  /** URL과 취소 신호로 이미지를 불러온다. 실패하면 반환한 Promise를 거부한다. */
  loadImage?:(currentResourceUrl:string,currentAbortSignal:AbortSignal)=>Promise<HTMLImageElement>};
/** 같은 URL은 한 번만 읽고 키별 이미지 사전을 반환한다. 키 충돌은 거부하며 로딩 실패 시 남은 요청을 중단하고 오류를 전달한다. */
export function loadMapResourceImages(currentResourceRecords:MapResourceRecord[],currentLoadOptions?:MapResourceLoadOptions):Promise<Record<string,HTMLImageElement>>;
