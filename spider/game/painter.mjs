import {WEB,FUNNEL,biomeById,clamp} from './catalog.mjs';
import {spriteFrame,drawSprite} from './sprites.mjs';
import {computeHungerVitality} from './vitality.mjs';
import {normalizeDecor} from './terrarium-custom.mjs';
import {MOLT_ANIM_DURATION,evaluateMoltAnimation,createMoltDustSystem,spawnMoltDustBurst,stepMoltDust} from './molt-fx.mjs';
import {
  STAGE_W,
  STAGE_H,
  OVERSCAN_X,
  OVERSCAN_Y,
  getBiomeAtmosphere,
  computeParallaxOffset,
  lerpParallax,
  computeShadowMetrics,
  computeRayIntensity
} from './depth.mjs';

const rows={idle:0,walk:1,jump:2,attack:3,hit:4,joy:0,sleep:1};
const kinds=['fly','cricket','worm','beetle'];
const LIGHT_SHAFTS=[
  {topX:175,topW:120,botX:315,botW:235,weight:0.78},
  {topX:435,topW:150,botX:585,botW:285,weight:1.0},
  {topX:710,topW:126,botX:845,botW:245,weight:0.86},
  {topX:945,topW:92,botX:1055,botW:185,weight:0.64}
];
const DEW_CLUSTERS=[
  [26,34,4.2,5.6,.28],[38,24,2.8,3.8,.22],[52,44,3.2,4.4,.26],[74,28,2.2,3.1,.2],
  [18,68,3.6,5.2,.24],[31,92,2.4,3.4,.18],[64,62,2.6,3.4,.19],[96,24,2.1,2.9,.18],
  [1120,38,4.0,5.5,.27],[1104,26,2.8,3.9,.22],[1088,52,3.1,4.3,.24],[1132,74,3.4,4.8,.23],
  [1066,30,2.2,3.0,.18],[1112,102,2.5,3.5,.19],[24,622,3.0,4.2,.18],[1124,614,3.2,4.5,.2]
];

const ellipse=(p,x,y,rx,ry,color)=>{p.fillStyle=color;p.beginPath();p.ellipse(x,y,rx,ry,0,0,Math.PI*2);p.fill();};
function line(p,points,color,width=1){p.strokeStyle=color;p.lineWidth=width;p.beginPath();points.forEach(([x,y],i)=>i?p.lineTo(x,y):p.moveTo(x,y));p.stroke();}

function softEllipse(q,x,y,rx,ry,innerColor,outerColor='rgba(0,0,0,0)'){
  q.save();
  q.translate(x,y);
  q.scale(1,ry/Math.max(1,rx));
  const g=q.createRadialGradient(0,0,0,0,0,rx);
  g.addColorStop(0,innerColor);
  g.addColorStop(1,outerColor);
  q.fillStyle=g;
  q.beginPath();
  q.arc(0,0,rx,0,Math.PI*2);
  q.fill();
  q.restore();
}

function drawBokehFoliage(q,x,y,rx,ry,angle,color){
  q.save();
  q.translate(x,y);
  q.rotate(angle);
  softEllipse(q,0,0,rx,ry,color,'rgba(0,0,0,0)');
  q.restore();
}

function createShadowSprite(){
  const c=document.createElement('canvas');c.width=128;c.height=48;
  const q=c.getContext('2d');
  softEllipse(q,64,24,62,22,'rgba(3,10,8,1)','rgba(3,10,8,0)');
  return c;
}

function createMoteSprite(atmo){
  const c=document.createElement('canvas');c.width=48;c.height=48;
  const q=c.getContext('2d');
  const g=q.createRadialGradient(24,24,0,24,24,24);
  g.addColorStop(0,atmo.moteCore);
  g.addColorStop(0.28,atmo.moteGlow);
  g.addColorStop(1,'rgba(0,0,0,0)');
  q.fillStyle=g;
  q.fillRect(0,0,48,48);
  return c;
}

function createRimSprite(atmo){
  const c=document.createElement('canvas');c.width=128;c.height=64;
  const q=c.getContext('2d');
  softEllipse(q,64,32,62,30,atmo.rimLight,'rgba(0,0,0,0)');
  return c;
}

function createRaysCanvas(atmo){
  const rw=STAGE_W+OVERSCAN_X*2,rh=620;
  const c=document.createElement('canvas');c.width=rw;c.height=rh;
  const q=c.getContext('2d');
  // Feathered multi-pass volumetric shafts — eliminates hard polygon edges completely
  const bands=[
    {scale:1.65,opacity:0.20},
    {scale:1.25,opacity:0.32},
    {scale:0.88,opacity:0.44},
    {scale:0.52,opacity:0.36}
  ];
  for(let i=0;i<LIGHT_SHAFTS.length;i++){
    const shaft=LIGHT_SHAFTS[i];
    const baseAlpha=atmo.rayBaseAlpha*shaft.weight;
    const topX=shaft.topX+OVERSCAN_X;
    const botX=shaft.botX+OVERSCAN_X;
    for(const band of bands){
      const a=baseAlpha*band.opacity;
      const grad=q.createLinearGradient(topX,0,botX,rh);
      grad.addColorStop(0,`rgba(${atmo.rayColor},${(a*1.25).toFixed(3)})`);
      grad.addColorStop(0.52,`rgba(${atmo.rayColor},${(a*0.64).toFixed(3)})`);
      grad.addColorStop(1,`rgba(${atmo.rayColor},0)`);
      q.fillStyle=grad;
      q.beginPath();
      q.moveTo(topX-shaft.topW*band.scale*.5,0);
      q.lineTo(topX+shaft.topW*band.scale*.5,0);
      q.lineTo(botX+shaft.botW*band.scale*.5,rh);
      q.lineTo(botX-shaft.botW*band.scale*.5,rh);
      q.closePath();
      q.fill();
    }
  }
  return c;
}

function createHouseCanvas(houseImg,pet,atmo){
  if(!houseImg)return null;
  const c=document.createElement('canvas');c.width=230;c.height=190;
  const q=c.getContext('2d');
  q.imageSmoothingEnabled=false;
  q.drawImage(houseImg,0,0,230,190);
  // Harmonize house shading with biome & night lighting while preserving crisp sprite alpha
  q.globalCompositeOperation='source-atop';
  if(pet.biome==='moon'){
    q.fillStyle=pet.lighting==='night'?'rgba(24,42,88,.44)':'rgba(44,72,126,.28)';
    q.fillRect(0,0,230,190);
  }else if(pet.biome==='amber'){
    q.fillStyle=pet.lighting==='night'?'rgba(38,24,42,.36)':'rgba(196,132,54,.16)';
    q.fillRect(0,0,230,190);
  }else if(pet.lighting==='night'){
    q.fillStyle='rgba(16,28,58,.40)';
    q.fillRect(0,0,230,190);
  }
  // Subtle roof canopy light and warm lantern bounce inside doorway
  softEllipse(q,115,34,92,30,atmo.rimLight);
  softEllipse(q,132,122,42,36,pet.lighting==='night'?'rgba(255,194,96,.42)':'rgba(255,204,112,.18)');
  softEllipse(q,56,132,20,18,pet.lighting==='night'?'rgba(255,198,104,.38)':'rgba(255,208,118,.14)');
  q.globalCompositeOperation='source-over';
  return c;
}

function stampShadow(p,sprite,x,y,rx,ry,alpha){
  if(!sprite||alpha<=0.005)return;
  p.save();
  p.globalAlpha=alpha;
  p.drawImage(sprite,x-rx,y-ry,rx*2,ry*2);
  p.restore();
}

function web(p,s,time,reduced,atmo,shadowSprite){
  if(!s.web)return;
  p.save();
  if(s.species==='weaver'){
    const shake=s.food&&['trapped','approach'].includes(s.food.phase)&&!reduced?Math.sin(time/39)*2:0;
    const count=Math.ceil(s.web*18);
    // Projected drop-shadow behind the orb web so it floats in front of the mossy backdrop
    p.save();
    p.translate(WEB.x+shake+8,WEB.y+10);
    p.globalAlpha=0.22*s.web;
    for(let i=0;i<count;i++){
      const a=i*Math.PI*2/18,x=Math.cos(a)*WEB.rx,y=Math.sin(a)*WEB.ry;
      line(p,[[0,0],[x*1.12,y*1.08]],'#040d0a',1.8);
    }
    for(let j=2;j<=9;j+=2){
      const r=j/9;if(r>s.web)break;
      p.beginPath();
      for(let i=0;i<=18;i++){
        const a=i*Math.PI*2/18,x=Math.cos(a)*WEB.rx*r,y=Math.sin(a)*WEB.ry*r;
        if(!i)p.moveTo(x,y);else{const mid=a-Math.PI/18;p.quadraticCurveTo(Math.cos(mid)*WEB.rx*r*.92,Math.sin(mid)*WEB.ry*r*.92,x,y);}
      }
      p.strokeStyle='#040d0a';p.lineWidth=1.6;p.stroke();
    }
    p.restore();

    p.translate(WEB.x+shake,WEB.y);
    for(let i=0;i<count;i++){
      const a=i*Math.PI*2/18,x=Math.cos(a)*WEB.rx,y=Math.sin(a)*WEB.ry;
      line(p,[[0,0],[x,y],[x*1.18,y*1.12]],'#cfe6e278',1.25);
    }
    for(let j=1;j<=9;j++){
      const r=j/9;if(r>s.web)break;
      p.beginPath();
      for(let i=0;i<=18;i++){
        const a=i*Math.PI*2/18,x=Math.cos(a)*WEB.rx*r,y=Math.sin(a)*WEB.ry*r;
        if(!i)p.moveTo(x,y);else{const mid=a-Math.PI/18;p.quadraticCurveTo(Math.cos(mid)*WEB.rx*r*.92,Math.sin(mid)*WEB.ry*r*.92,x,y);}
      }
      p.strokeStyle=j%3===0?'#e3f5f2b8':'#d7eceb68';p.lineWidth=j%3===0?1.35:.85;p.stroke();
    }
    for(let i=0;i<14*s.web;i++){
      const a=i*2.399,r=.28+(i%4)*.2,dx=Math.cos(a)*WEB.rx*r,dy=Math.sin(a)*WEB.ry*r;
      const shimmer=reduced?.75:.55+.45*Math.sin(time/950+i*1.7);
      ellipse(p,dx+.6,dy+1.1,2.0,2.7,'rgba(6,20,16,.28)');
      ellipse(p,dx,dy,1.9,2.6,`rgba(224,246,238,${(.55+.25*shimmer).toFixed(2)})`);
      ellipse(p,dx-.5,dy-.8,.8,1.0,`rgba(255,255,255,${(.62+.34*shimmer).toFixed(2)})`);
    }
  }else if(s.species==='funnel'){
    p.globalAlpha=s.web;
    const bx=FUNNEL.x-16,by=FUNNEL.y-4;
    // Excavated dark earth burrow berm & sunken pit in the moss
    stampShadow(p,shadowSprite,bx,by+12,84,26,0.48);
    ellipse(p,bx,by+2,64,26,'#4b3422');
    ellipse(p,bx-4,by-4,56,22,'#5e432d');
    const hole=p.createRadialGradient(bx-6,by-2,4,bx,by+2,44);
    hole.addColorStop(0,'#050403');
    hole.addColorStop(0.58,'#18100a');
    hole.addColorStop(0.88,'#312116');
    hole.addColorStop(1,'#4d3624');
    p.fillStyle=hole;
    p.beginPath();p.ellipse(bx,by+1,42,17,0,0,Math.PI*2);p.fill();
    // Subtle ivory silk rim & fine ground-hugging tripwires
    p.strokeStyle='rgba(232,226,212,.45)';p.lineWidth=1.5;
    p.beginPath();p.ellipse(bx,by+1,44,18,0,0,Math.PI*2);p.stroke();
    for(let i=0;i<9;i++){
      const spread=(i/8-0.5)*56;
      line(p,[[bx+36,by+spread*0.25],[bx+145,by+spread*0.65],[bx+245,by+spread]],'rgba(235,230,218,.34)',0.9);
    }
  }
  p.restore();
}

export function createPainter(p,assets){
  let background=null,foreground=null,glass=null,raysCanvas=null,houseCanvas=null,moteSprite=null,rimSprite=null,shadowSprite=null,lanternSprite=null,key='';
  let smoothParallax={x:0,y:0};
  const moltFx={init:false,lastMolts:0,active:false,startedAt:0,originX:540,originY:552,facing:1,burst:false,dust:createMoltDustSystem(30)};

  function buildBackground(pet,atmo){
    const bw=STAGE_W+OVERSCAN_X*2,bh=STAGE_H+OVERSCAN_Y*2;
    background=document.createElement('canvas');background.width=bw;background.height=bh;
    const q=background.getContext('2d');q.imageSmoothingEnabled=false;q.filter=biomeById(pet.biome).filter;
    const image=assets.terrarium,r=Math.max(bw/image.width,bh/image.height);
    q.drawImage(image,(bw-image.width*r)/2,(bh-image.height*r)/2,image.width*r,image.height*r);
    q.filter='none';

    const mist=q.createLinearGradient(0,90,0,bh-120);
    mist.addColorStop(0,atmo.mistTop);
    mist.addColorStop(0.45,atmo.mistMid);
    mist.addColorStop(0.84,atmo.mistLow);
    mist.addColorStop(1,'rgba(0,0,0,0)');
    q.fillStyle=mist;
    q.fillRect(0,90,bw,bh-180);

    q.save();
    q.globalCompositeOperation='screen';
    softEllipse(q,585+OVERSCAN_X,562+OVERSCAN_Y,210,54,atmo.floorPool);
    softEllipse(q,845+OVERSCAN_X,552+OVERSCAN_Y,155,42,atmo.floorPool);
    q.restore();

    if(pet.biome==='amber'){
      for(let i=0;i<42;i++){
        const lx=80+(i*83)%1000+OVERSCAN_X,ly=500+(i*17)%135+OVERSCAN_Y;
        q.save();q.translate(lx,ly);q.rotate(i*.7);
        ellipse(q,2,3.5,12,4.4,'rgba(12,7,4,.34)');
        ellipse(q,0,0,12,4,i%2?'#cf984e':'#8f5e3a');
        ellipse(q,-2,-1,6,1.5,'rgba(255,232,184,.28)');
        q.restore();
      }
    }
    if(pet.biome==='moon'){
      for(const [x,y,scale] of [[90,535,1],[1045,556,1.2],[961,501,.55],[137,559,.5]]){
        const mx=x+OVERSCAN_X,my=y+OVERSCAN_Y;
        softEllipse(q,mx,my+3,38*scale,12*scale,'rgba(148,198,255,.34)');
        ellipse(q,mx,my+2,15*scale,4.5*scale,'rgba(4,9,22,.48)');
        q.save();q.translate(mx,my);q.scale(scale,scale);
        q.shadowColor='#b2cafa';q.shadowBlur=22;
        q.fillStyle='#c1cee2';q.fillRect(-3,-29,7,32);
        ellipse(q,0,-30,25,11,'#849ec2');
        ellipse(q,0,-33,20,6,'rgba(204,226,255,.28)');
        ellipse(q,-8,-33,4,2,'#eef4ff');ellipse(q,9,-28,3,2,'#eef4ff');
        q.restore();
      }
    }
    if(pet.lighting==='night'){
      const nightGrad=q.createLinearGradient(0,0,0,bh);
      nightGrad.addColorStop(0,'rgba(12,18,42,.56)');
      nightGrad.addColorStop(0.65,'rgba(14,22,46,.48)');
      nightGrad.addColorStop(1,'rgba(7,12,28,.62)');
      q.fillStyle=nightGrad;q.fillRect(0,0,bw,bh);
    }
  }

  function buildForeground(atmo){
    const fw=STAGE_W+OVERSCAN_X*2,fh=STAGE_H+OVERSCAN_Y*2;
    foreground=document.createElement('canvas');foreground.width=fw;foreground.height=fh;
    const q=foreground.getContext('2d');

    // Soft bottom soil & moss depth-of-field lip framing the vivarium floor
    const bottomRim=q.createLinearGradient(0,fh-74,0,fh);
    bottomRim.addColorStop(0,'rgba(0,0,0,0)');
    bottomRim.addColorStop(0.58,'rgba(5,12,10,.30)');
    bottomRim.addColorStop(1,atmo.fgSilhouette);
    q.fillStyle=bottomRim;
    q.fillRect(0,fh-74,fw,74);

    // Organic out-of-focus foreground bokeh moss & corner foliage clusters (zero harsh vector sticks)
    drawBokehFoliage(q,OVERSCAN_X+35,fh-10,145,56,-.18,atmo.fgSilhouette);
    drawBokehFoliage(q,OVERSCAN_X+155,fh+4,120,38,.08,atmo.fgSilhouette);
    drawBokehFoliage(q,OVERSCAN_X-10,fh-78,96,34,-.52,atmo.fgSilhouette);
    drawBokehFoliage(q,fw-OVERSCAN_X-38,fh-12,150,58,.18,atmo.fgSilhouette);
    drawBokehFoliage(q,fw-OVERSCAN_X-162,fh+4,122,38,-.08,atmo.fgSilhouette);
    drawBokehFoliage(q,fw-OVERSCAN_X+12,fh-82,98,34,.52,atmo.fgSilhouette);
    // Soft overhead bokeh canopy framing in top corners
    q.save();
    q.globalAlpha=0.62;
    drawBokehFoliage(q,OVERSCAN_X+10,12,138,44,.28,atmo.fgSilhouette);
    drawBokehFoliage(q,fw-OVERSCAN_X-12,14,142,46,-.28,atmo.fgSilhouette);
    q.restore();
  }

  function buildGlass(atmo){
    glass=document.createElement('canvas');glass.width=STAGE_W;glass.height=STAGE_H;
    const q=glass.getContext('2d');

    const vignette=q.createRadialGradient(STAGE_W*.52,STAGE_H*.48,220,STAGE_W*.5,STAGE_H*.5,745);
    vignette.addColorStop(0,'rgba(0,0,0,0)');
    vignette.addColorStop(0.74,'rgba(4,12,10,.14)');
    vignette.addColorStop(1,atmo.vignetteEdge);
    q.fillStyle=vignette;q.fillRect(0,0,STAGE_W,STAGE_H);

    const topShadow=q.createLinearGradient(0,0,0,64);
    topShadow.addColorStop(0,'rgba(2,7,6,.50)');
    topShadow.addColorStop(0.45,'rgba(2,7,6,.16)');
    topShadow.addColorStop(1,'rgba(2,7,6,0)');
    q.fillStyle=topShadow;q.fillRect(0,0,STAGE_W,64);

    const leftWall=q.createLinearGradient(0,0,34,0);
    leftWall.addColorStop(0,'rgba(2,8,7,.38)');
    leftWall.addColorStop(1,'rgba(2,8,7,0)');
    q.fillStyle=leftWall;q.fillRect(0,0,34,STAGE_H);

    const rightWall=q.createLinearGradient(STAGE_W,0,STAGE_W-34,0);
    rightWall.addColorStop(0,'rgba(2,8,7,.38)');
    rightWall.addColorStop(1,'rgba(2,8,7,0)');
    q.fillStyle=rightWall;q.fillRect(STAGE_W-34,0,34,STAGE_H);

    q.save();
    const sheenA=q.createLinearGradient(45,0,295,250);
    sheenA.addColorStop(0,'rgba(255,255,255,0)');
    sheenA.addColorStop(0.42,atmo.glassTint);
    sheenA.addColorStop(0.55,'rgba(255,255,255,.045)');
    sheenA.addColorStop(1,'rgba(255,255,255,0)');
    q.fillStyle=sheenA;
    q.beginPath();
    q.moveTo(65,0);q.lineTo(225,0);q.lineTo(42,275);q.lineTo(0,220);q.closePath();
    q.fill();

    const sheenB=q.createLinearGradient(STAGE_W-260,0,STAGE_W,320);
    sheenB.addColorStop(0,'rgba(255,255,255,0)');
    sheenB.addColorStop(0.5,atmo.glassTint);
    sheenB.addColorStop(1,'rgba(255,255,255,0)');
    q.fillStyle=sheenB;
    q.beginPath();
    q.moveTo(STAGE_W-125,0);q.lineTo(STAGE_W-48,0);q.lineTo(STAGE_W-220,310);q.lineTo(STAGE_W-275,295);q.closePath();
    q.fill();
    q.restore();

    for(const [dx,dy,rx,ry,a] of DEW_CLUSTERS){
      q.save();
      q.globalAlpha=a;
      ellipse(q,dx+.7,dy+1.1,rx,ry,'rgba(2,10,8,.32)');
      ellipse(q,dx,dy,rx,ry,atmo.dewColor);
      ellipse(q,dx-rx*.3,dy-ry*.3,Math.max(.8,rx*.34),Math.max(.8,ry*.28),'rgba(255,255,255,.72)');
      q.restore();
    }

    q.strokeStyle='rgba(232,250,240,.11)';
    q.lineWidth=1.5;
    q.strokeRect(1.5,1.5,STAGE_W-3,STAGE_H-3);
  }

  function prepare(pet){
    const next=pet.biome+pet.lighting;
    if(key===next&&background&&foreground&&glass&&raysCanvas&&moteSprite&&rimSprite&&shadowSprite&&lanternSprite)return;
    key=next;
    const atmo=getBiomeAtmosphere(pet.biome,pet.lighting);
    if(!shadowSprite)shadowSprite=createShadowSprite();
    if(!lanternSprite){
      lanternSprite=document.createElement('canvas');lanternSprite.width=128;lanternSprite.height=64;
      const lq=lanternSprite.getContext('2d');
      softEllipse(lq,64,32,62,30,'rgba(255,198,96,1)','rgba(255,168,64,0)');
    }
    moteSprite=createMoteSprite(atmo);
    rimSprite=createRimSprite(atmo);
    raysCanvas=createRaysCanvas(atmo);
    houseCanvas=createHouseCanvas(assets.house,pet,atmo);
    buildBackground(pet,atmo);
    buildForeground(atmo);
    buildGlass(atmo);
  }

  function drawHouse(pet,time,reduced){
    const decor=normalizeDecor(pet?.decor);
    // Natural rocky cave / root hollow / earthen pit shelter (replaces wooden cottage)
    stampShadow(p,shadowSprite,174,552,126,28,0.52);
    const cx=176,cy=512;
    p.save();
    if(decor.shelter==='roots'){
      ellipse(p,cx-8,cy-12,92,62,'#4b3727');
      ellipse(p,cx-22,cy-34,74,32,'#4d713c');
      p.strokeStyle='#7a5738';p.lineWidth=14;p.lineCap='round';
      p.beginPath();p.moveTo(cx-44,cy-46);p.quadraticCurveTo(cx-86,cy-8,cx-90,cy+38);p.stroke();
      p.beginPath();p.moveTo(cx+26,cy-48);p.quadraticCurveTo(cx+76,cy-4,cx+82,cy+38);p.stroke();
    }else if(decor.shelter==='burrow'){
      ellipse(p,cx,cy+14,104,42,'#463122');
      ellipse(p,cx-6,cy-10,88,34,'#51743e');
    }else{
      // Default mossy rocky cave
      ellipse(p,cx-44,cy+4,56,48,'#4e5a54');
      ellipse(p,cx+46,cy+8,52,44,'#47534d');
      ellipse(p,cx,cy-34,82,42,'#5d6b64');
      ellipse(p,cx-4,cy-52,66,22,'#5c8646');
    }
    // Recessed dark cavern mouth
    const g=p.createRadialGradient(cx+6,cy+16,6,cx+6,cy+16,52);
    g.addColorStop(0,'#050706');
    g.addColorStop(0.75,'#141916');
    g.addColorStop(1,'rgba(20,25,22,0)');
    p.fillStyle=g;
    p.beginPath();p.ellipse(cx+6,cy+16,48,38,0,0,Math.PI*2);p.fill();
    if(lanternSprite){
      const flicker=reduced?1:.94+.06*Math.sin(time/520);
      p.globalAlpha=(pet.lighting==='night'?.24:.1)*flicker;
      p.drawImage(lanternSprite,150,518,128,46);
    }
    // Optional custom decor props in 2D fallback
    if(decor.props.crystals){
      p.fillStyle='#8ee5d8';
      p.beginPath();p.moveTo(920,512);p.lineTo(932,456);p.lineTo(944,512);p.closePath();p.fill();
      p.fillStyle='#59beb0';
      p.beginPath();p.moveTo(940,514);p.lineTo(954,474);p.lineTo(962,514);p.closePath();p.fill();
    }
    if(decor.props.cairn){
      ellipse(p,710,516,24,10,'#76807b');
      ellipse(p,711,504,17,8,'#918e82');
      ellipse(p,710,494,11,6,'#76807b');
    }
    p.restore();
  }

  function prey(f,time,alpha=1){
    const index=kinds.indexOf(f.kind),frame=Math.floor(time/(f.kind==='worm'?150:90))%4;
    const trapped=['trapped','approach','wrap'].includes(f.phase),wiggle=trapped?Math.sin(time/45)*2:0;
    const hop=f.phase==='roam'?(f.kind==='fly'?Math.sin(time/90)*7:f.kind==='cricket'?Math.max(0,Math.sin(time/170))*12:0):0;
    if(!trapped||f.y>465){
      const lift=clamp(Math.abs(hop)/14,0,1);
      stampShadow(p,shadowSprite,f.x,f.y+11,22*(1-lift*.24),6.5*(1-lift*.2),0.38*alpha*(1-lift*.42));
    }
    p.save();p.globalAlpha=alpha;p.translate(Math.round(f.x+wiggle),Math.round(f.y+hop));p.scale(f.direction||1,1);
    p.imageSmoothingEnabled=false;
    if(assets.prey)p.drawImage(assets.prey,frame*64,index*64,64,64,-27,-40,54,54);else p.drawImage(assets[kinds[index]],-27,-40,54,54);
    p.restore();
    if(f.wrap){
      p.save();p.translate(f.x,f.y-14);p.rotate(-.3);
      ellipse(p,2,4,29,18,`rgba(8,14,12,${(f.wrap*.24).toFixed(2)})`);
      ellipse(p,0,0,28,18,`rgba(229,231,216,${(f.wrap*.78).toFixed(2)})`);
      ellipse(p,-5,-5,14,6,`rgba(255,255,248,${(f.wrap*.34).toFixed(2)})`);
      for(let i=0;i<Math.ceil(f.wrap*16);i++){p.beginPath();p.ellipse((i%3-1)*3,0,28-i%4,16,(i-8)*.12,0,Math.PI*2);p.strokeStyle='#ecf0decc';p.lineWidth=1.2;p.stroke();}p.restore();
    }
  }

  function drawSpiderShadow(s){
    if(s.y>470){
      const m=computeShadowMetrics(s.y,s.jump,s.scale);
      stampShadow(p,shadowSprite,s.x,s.y+4,m.outerRx,m.outerRy,m.outerAlpha);
      ellipse(p,s.x,s.y+2,m.coreRx,m.coreRy,`rgba(3,9,7,${m.coreAlpha.toFixed(3)})`);
    }else if(s.species==='weaver'){
      stampShadow(p,shadowSprite,s.x+10,s.y-36,36*s.scale,24*s.scale,0.22);
    }
  }

  return {
    draw(s,pet,time,reduced,placing,pointer,selectedFood,look=null){
      prepare(pet);
      const atmo=getBiomeAtmosphere(pet.biome,pet.lighting);
      const targetOffset=computeParallaxOffset(look,reduced,16,10);
      smoothParallax=reduced?{x:0,y:0}:lerpParallax(smoothParallax,targetOffset,0.14);
      const px=smoothParallax.x,py=smoothParallax.y;

      p.clearRect(0,0,STAGE_W,STAGE_H);
      // Layer 1: Overscanned parallax backdrop with mist, floor light pools & biome props
      p.imageSmoothingEnabled=false;
      p.drawImage(background,-OVERSCAN_X+px*0.75,-OVERSCAN_Y+py*0.75);

      // Layer 2: Pre-baked feathered volumetric canopy god-rays / moonbeams
      p.save();
      const rayPulse=computeRayIntensity(1,time,0,reduced);
      const raySway=reduced?0:Math.sin(time/4200)*8;
      p.globalAlpha=clamp(rayPulse,0.78,1);
      p.imageSmoothingEnabled=true;
      p.drawImage(raysCanvas,-OVERSCAN_X+px*0.4+raySway,0);
      p.restore();

      // Layer 3: Far-plane cached bokeh motes (behind house & spider)
      p.save();
      for(let i=0;i<14;i++){
        const pulse=reduced?.55:(Math.sin(time/1700+i*1.3)+1)/2;
        const x=(i*197+97)%STAGE_W+(reduced?0:Math.sin(time/6800+i)*15)+px*0.48;
        const y=(i*73+76)%545+(reduced?0:Math.cos(time/5900+i)*6)+py*0.35;
        const r=3.5+pulse*4.5;
        p.globalAlpha=.18+pulse*.44;
        p.drawImage(moteSprite,x-r,y-r,r*2,r*2);
      }
      p.restore();

      // Layer 4: Natural spider shelter + 3D/2D orb web or earthen funnel burrow (floor silk trails removed)
      drawHouse(pet,time,reduced);
      web(p,s,time,reduced,atmo,shadowSprite);

      // Layer 5: Prey & silk tether
      if(s.food){
        const f=s.food;
        prey(f,reduced?0:time,f.phase==='eat'?clamp(1-f.elapsed/2200,.15,1):1);
        if(f.phase==='wrap')line(p,[[s.x,s.y-65*s.scale],[f.x+Math.sin(time/60)*24,f.y-13+Math.cos(time/60)*12]],'#f5f1dbcc',1.8);
      }
      if(placing&&pointer){
        prey({kind:selectedFood,...pointer,phase:'roam'},reduced?0:time,.52);
        p.strokeStyle='#f1dfb5';p.lineWidth=1.4;p.setLineDash([5,5]);p.beginPath();p.arc(pointer.x,pointer.y-12,34,0,Math.PI*2);p.stroke();p.setLineDash([]);
      }

      // Layer 6: Dynamic two-tier spider shadow + hunger-modulated subtle vitality glow + molt emergence FX
      drawSpiderShadow(s);
      const curMolts=Number.isSafeInteger(pet?.molts)?pet.molts:0;
      if(!moltFx.init){
        moltFx.init=true;moltFx.lastMolts=curMolts;
        if(curMolts>0&&Number.isFinite(pet?.lastMoltAt)&&Date.now()-pet.lastMoltAt<4500){
          moltFx.active=true;moltFx.startedAt=time;moltFx.originX=s.x;moltFx.originY=s.y-s.jump;moltFx.facing=s.facing;moltFx.burst=false;
        }
      }else if(curMolts>moltFx.lastMolts){
        moltFx.lastMolts=curMolts;moltFx.active=true;moltFx.startedAt=time;moltFx.originX=s.x;moltFx.originY=s.y-s.jump;moltFx.facing=s.facing;moltFx.burst=false;
      }else if(curMolts<moltFx.lastMolts){
        moltFx.lastMolts=curMolts;
      }
      let moltAnim=null;
      if(moltFx.active){
        const pMolt=clamp((time-moltFx.startedAt)/(MOLT_ANIM_DURATION*1000),0,1);
        moltAnim=evaluateMoltAnimation(pMolt,s.scale*0.92,s.scale,reduced);
        if(!moltFx.burst&&pMolt>=0.15){
          moltFx.burst=true;
          spawnMoltDustBurst(moltFx.dust,{x:0,y:0.25,z:0},moltFx.facing>=0?0:Math.PI,1.0,28);
        }
        if(pMolt>=1)moltFx.active=false;
      }
      stepMoltDust(moltFx.dust,0.032,reduced);

      const vitality=computeHungerVitality(pet?.hunger);
      const auraPulse=reduced?1:1+Math.sin(time/850)*(0.04+vitality.vitality*0.05);
      p.save();
      const auraR=96*s.scale*vitality.auraScale*auraPulse;
      const auraY=s.y-s.jump-62*s.scale;
      const auraGrad=p.createRadialGradient(s.x,auraY,6*s.scale,s.x,auraY,auraR);
      const auraRgb=vitality.isCritical?'128,144,150':pet?.biome==='amber'?'255,226,166':pet?.biome==='moon'?'194,226,255':'224,248,204';
      auraGrad.addColorStop(0,`rgba(${auraRgb},${(vitality.auraOpacity*0.85).toFixed(3)})`);
      auraGrad.addColorStop(0.55,`rgba(${auraRgb},${(vitality.auraOpacity*0.32).toFixed(3)})`);
      auraGrad.addColorStop(1,`rgba(${auraRgb},0)`);
      p.fillStyle=auraGrad;
      p.beginPath();p.arc(s.x,auraY,auraR,0,Math.PI*2);p.fill();
      p.restore();

      // Separating translucent old exoskeleton silhouette in 2D fallback
      if(moltAnim&&moltAnim.shellOpacity>0.03){
        const sepX=moltFx.originX-moltFx.facing*moltAnim.separation*88*s.scale;
        const sepY=moltFx.originY-Math.sin(moltAnim.separation*Math.PI)*18;
        p.save();
        p.globalAlpha=moltAnim.shellOpacity*0.65;
        p.filter='grayscale(0.75) brightness(1.55) sepia(0.35)';
        p.imageSmoothingEnabled=false;
        if(s.species==='jumper'){
          const size=206*s.scale;
          p.translate(Math.round(sepX),Math.round(sepY));
          p.scale(moltFx.facing,1);
          p.drawImage(assets.spider,0,0,128,128,-size/2,-size*.844,size,size);
        }else{
          drawSprite(p,assets[s.species],s.species,0,sepX,sepY,196*s.scale,moltFx.facing);
        }
        p.filter='none';
        p.restore();
      }

      p.save();
      p.imageSmoothingEnabled=false;
      const mBright=moltAnim?vitality.cssBrightness+moltAnim.teneralColorMix*0.38:vitality.cssBrightness;
      const mSat=moltAnim?vitality.cssSaturate*(1-moltAnim.teneralColorMix*0.42):vitality.cssSaturate;
      p.globalAlpha=moltAnim?moltAnim.spiderOpacity:1;
      p.filter=`brightness(${mBright.toFixed(3)}) saturate(${mSat.toFixed(3)})`;
      if(s.species==='jumper'){
        const extra=['joy','sleep'].includes(s.clip)&&assets.extra,image=extra?assets.extra:assets.spider,row=extra?rows[s.clip]:rows[s.clip==='joy'?'jump':s.clip==='sleep'?'idle':s.clip];
        const frame=reduced&&!['attack','walk','jump'].includes(s.clip)?0:Math.floor((time-s.started)/(s.clip==='walk'?90:150))%6,size=220*s.scale;
        p.save();p.translate(Math.round(s.x),Math.round(s.y-s.jump));p.scale(s.facing,1);p.drawImage(image,Math.max(0,frame)*128,row*128,128,128,-size/2,-size*.844,size,size);p.restore();
      }else{
        const weaving=!s.food&&s.web<1?'wrap':s.food?.phase;
        const frame=spriteFrame(s.species,s.clip,weaving,time-s.started,reduced);
        drawSprite(p,assets[s.species],s.species,frame,s.x,s.y-s.jump,210*s.scale,s.facing);
      }
      p.filter='none';
      p.restore();

      // Drifting 2D molt dust particles
      if(moltFx.dust.activeCount>0){
        p.save();
        for(const pt of moltFx.dust.particles){
          if(!pt.active||pt.opacity<=0.02)continue;
          const dx=moltFx.originX+pt.x*82;
          const dy=moltFx.originY-pt.y*82-22*s.scale;
          const rad=Math.max(1.6,pt.scale*56);
          p.fillStyle=pt.kind==='flake'?`rgba(242,226,188,${pt.opacity.toFixed(2)})`:`rgba(248,242,226,${(pt.opacity*0.85).toFixed(2)})`;
          p.beginPath();p.arc(dx,dy,rad,0,Math.PI*2);p.fill();
        }
        p.restore();
      }
      if(rimSprite){
        p.save();
        p.globalAlpha=0.18+vitality.vitality*0.64;
        const rx=54*s.scale*vitality.auraScale,ry=34*s.scale*vitality.auraScale;
        p.drawImage(rimSprite,s.x-rx,s.y-s.jump-72*s.scale-ry,rx*2,ry*2);
        p.restore();
      }

      // Layer 7: Foreground bokeh fireflies (opposite parallax for true 3D depth)
      p.save();
      p.imageSmoothingEnabled=true;
      for(let i=0;i<8;i++){
        const pulse=reduced?.58:(Math.sin(time/1350+i*2.1)+1)/2;
        const x=(i*241+130)%STAGE_W+(reduced?0:Math.cos(time/5200+i)*22)-px*0.85;
        const y=(i*113+130)%590+(reduced?0:Math.sin(time/4600+i)*10)-py*0.65;
        const r=6+pulse*6;
        p.globalAlpha=.24+pulse*.52;
        p.drawImage(moteSprite,x-r,y-r,r*2,r*2);
      }
      p.restore();

      // Layer 8: Soft depth-of-field foreground foliage framing & bottom moss lip
      p.imageSmoothingEnabled=true;
      p.drawImage(foreground,-OVERSCAN_X-px*1.05,-OVERSCAN_Y-py*0.85);

      // Layer 9: Physical glass terrarium pane (top lid shadow, specular reflection, dew beads)
      p.drawImage(glass,0,0);

      // Layer 10: Floating sleep/reaction speech above glass glare for crystal readability
      if(s.mode==='sleeping'){p.font='24px Georgia';p.textAlign='left';p.fillStyle='#dfebd7';p.shadowColor='#081510';p.shadowBlur=6;p.fillText('z Z',s.x+25,s.y-100);p.shadowBlur=0;}
      if(s.reaction&&time<s.reactionUntil){p.font='600 21px system-ui';p.textAlign='center';p.fillStyle='#ffefd2';p.shadowColor='#10251c';p.shadowBlur=8;p.fillText(s.reaction,s.x,s.y-180*s.scale);p.shadowBlur=0;}
    },
    dispose(){background=null;foreground=null;glass=null;raysCanvas=null;houseCanvas=null;moteSprite=null;rimSprite=null;shadowSprite=null;lanternSprite=null;key='';}
  };
}
