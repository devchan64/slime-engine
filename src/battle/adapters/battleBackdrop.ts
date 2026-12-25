import type Phaser from 'phaser';

/** 전투 연출의 바탕과 맵 배경을 공통 비율로 배치한다. */
export function drawBattleBackdrop(scene:Phaser.Scene,key:string,origin:{x:number;y:number},width:number,height:number,backgroundHeight:number,depth:number){
  const source=scene.textures.get(key).getSourceImage() as HTMLImageElement;
  const scale=Math.max(width/source.width,backgroundHeight/source.height);
  const cropWidth=width/scale,cropHeight=backgroundHeight/scale;
  const backdrop=scene.add.rectangle(origin.x+width/2,origin.y+height/2,width,height,0x07131b).setDepth(depth);
  const image=scene.add.image(origin.x+width/2,origin.y+height/2,key).setOrigin(0.5).setScale(scale)
    .setCrop((source.width-cropWidth)/2,(source.height-cropHeight)/2,cropWidth,cropHeight).setDepth(depth);
  return {backdrop,image};
}

/** 게임과 검수기가 같은 배경·그림자·효과 레이어를 구성한다. */
export function createBattleStage(scene:Phaser.Scene,options:{backgroundKey:string;effectKey:string;origin:{x:number;y:number};width:number;height:number;backgroundHeight:number;depth:number}){
  const backdrop=drawBattleBackdrop(scene,options.backgroundKey,options.origin,options.width,options.height,options.backgroundHeight,options.depth);
  const shadows=scene.add.graphics().setDepth(options.depth+1);
  const effect=scene.add.image(0,0,options.effectKey).setOrigin(0.5).setDepth(options.depth+3).setVisible(false);
  return {...backdrop,shadows,effect};
}
