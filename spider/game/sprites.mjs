import {atlases} from './atlases.mjs';
export function spriteFrame(species,clip,phase,time,reduced=false){
  const row=phase==='wrap'?3:clip==='sleep'?4:clip==='joy'||clip==='hit'?5:clip==='attack'||clip==='jump'?2:clip==='walk'?1:0;
  const duration=phase==='wrap'?130:clip==='walk'?95:clip==='attack'?110:clip==='sleep'?280:170;
  const frame=reduced&&row===0?0:Math.floor(Math.max(0,time)/duration)%6;
  return atlases[species].frames[row*6+frame];
}
export function drawSprite(p,image,species,frame,x,y,width,facing=1){
  const cellWidth=atlases[species].width/6,ratio=width/cellWidth;
  const [sx,sy,sw,sh]=frame.rect,[ax,ay]=frame.anchor;
  p.save();p.translate(Math.round(x),Math.round(y));p.scale(facing,1);p.imageSmoothingEnabled=false;
  p.drawImage(image,sx,sy,sw,sh,Math.round(-ax*ratio),Math.round(-ay*ratio),Math.round(sw*ratio),Math.round(sh*ratio));p.restore();
}
