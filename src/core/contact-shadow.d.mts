type Point={x:number;y:number};
type ShadowLayer={width:number;height:number;alpha:number};
type Graphics={fillStyle(color:number,alpha:number):unknown;fillEllipse(x:number,y:number,width:number,height:number,segments:number):unknown};
export const CONTACT_SHADOW_STOPS:readonly Readonly<{radius:number;opacity:number}>[];
export function drawContactGradient(graphics:Graphics,point:Point,color:number,width:number,height:number,opacity:number):void;
export function drawFieldContactGradient(graphics:Graphics,point:Point,metrics:{color:number;outer:ShadowLayer;core:ShadowLayer},color?:number,sizeScale?:number,alphaScale?:number):void;
