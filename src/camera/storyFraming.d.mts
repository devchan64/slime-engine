type Point={x:number;y:number};
export function composeCast(actors:(Point & {name:string})[],mover:string|undefined,path:Point[],height:number):
  {offsets:Map<string,number>;occupied:Point[]};
type StoryCastPoint=Point & {bodyHeight?:number};
export function fitStoryCastZoom(castGroundPoints:StoryCastPoint[],viewportPixelWidth:number,viewportPixelHeight:number,referenceBodyHeight:number):number;
export function frameCast(center:Point,target:StoryCastPoint,points:StoryCastPoint[],width:number,height:number,body:number):Point;
export function obstructsCast(bounds:{left:number;right:number;top:number;bottom:number},points:Point[],h:number):boolean;
export function frameOpeningFormation(projectedUnitPositions:Point[],viewportPixelWidth:number,viewportPixelHeight:number,referenceBodyHeight:number,defaultCameraZoom:number):(Point & {zoom:number})|undefined;
