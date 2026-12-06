import * as THREE from '../cosmic/vendor/three.module.js';
import {buildOrbitRingPoints, computeOrbitalPosition} from './navigation.mjs';
import {ORBIT_TILT_DESKTOP, ORBIT_TILT_MOBILE, ORBIT_SHELLS_DESKTOP, ORBIT_SHELLS_MOBILE} from './worlds.mjs';

const noise = `
float hash(vec3 p){p=fract(p*.3183099+vec3(.13,.37,.73));p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float noise3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){float f=0.,a=.5;for(int i=0;i<5;i++){f+=noise3(p)*a;p=p*2.03+vec3(3.1,1.7,5.2);a*=.5;}return f;}
`;
const vertex=`varying vec3 vPos;varying vec3 vNormal;varying vec3 vView;void main(){vPos=position;vec4 p=modelViewMatrix*vec4(position,1.);vView=-p.xyz;vNormal=normalize(normalMatrix*normal);gl_Position=projectionMatrix*p;}`;
const fragment=`
uniform float uSeed;uniform float uKind;uniform float uRadius;uniform float uTime;uniform float uHover;uniform vec3 uColor;
varying vec3 vPos;varying vec3 vNormal;varying vec3 vView;
${noise}
void main(){
 vec3 p=vPos/uRadius,n=normalize(vNormal),view=normalize(vView);float seed=uSeed;
 float terrain=fbm(p*3.25+seed),detail=fbm(p*22.+seed),cloud=fbm(p*7.5+vec3(seed,uTime*.012,seed));
 float light=dot(n,normalize(vec3(-.9,.45,.48)));float day=smoothstep(-.18,.7,light);float rim=pow(1.-max(0.,dot(n,view)),3.6);
 vec3 surface;
 if(uKind<.5){
  float plasma=fbm(p*7.+seed+vec3(uTime*.018,0,0));float veins=pow(1.-abs(plasma-.52)*2.,6.);
  surface=mix(vec3(.65,.17,.04),vec3(1.,.9,.64),smoothstep(.2,.77,plasma));
  surface+=vec3(1.,.52,.16)*veins*.48;surface*=.78+.24*max(0.,dot(n,view));
 }else{
  if(uKind<1.5){
   float land=smoothstep(.48,.54,terrain);vec3 ground=mix(vec3(.16,.24,.17),vec3(.49,.44,.29),detail);
   surface=mix(vec3(.02,.11,.27),ground,land);float ice=smoothstep(.75,.92,abs(p.y)+terrain*.13);surface=mix(surface,vec3(.75,.88,.94),ice);
   float clouds=smoothstep(.51,.68,cloud);surface=mix(surface,vec3(.92,.96,.98),clouds*.58);
  }else if(uKind<2.5){
   surface=mix(vec3(.06,.03,.16),vec3(.40,.22,.60),smoothstep(.32,.66,terrain));
   float veins=1.-smoothstep(.008,.028,abs(terrain-.51));surface+=vec3(.26,.68,.65)*veins*.48;
   surface=mix(surface,vec3(.65,.56,.82),smoothstep(.55,.72,cloud)*.52);
  }else if(uKind<3.5){
   surface=mix(vec3(.014,.09,.13),mix(vec3(.09,.22,.15),vec3(.40,.48,.27),detail),smoothstep(.39,.51,terrain));
   surface=mix(surface,vec3(.74,.88,.78),smoothstep(.56,.72,cloud)*.67);
  }else if(uKind<4.5){
   surface=mix(vec3(.18,.07,.04),vec3(.70,.38,.21),terrain);surface*=.67+detail*.75;
   float cracks=smoothstep(.43,.50,fbm(p*14.+seed));surface*=.65+cracks*.35;
   surface=mix(surface,vec3(.72,.62,.51),smoothstep(.84,.98,abs(p.y)+terrain*.08)*.6);
  }else if(uKind<5.5){
   float bands=.5+.5*sin(p.y*34.+fbm(p*5.+seed)*7.);surface=mix(vec3(.27,.22,.33),vec3(.85,.75,.66),bands);
   surface*=.67+terrain*.7;surface=mix(surface,vec3(.82,.67,.49),smoothstep(.52,.7,detail)*.35);
  }else{
   surface=mix(vec3(.035,.07,.06),vec3(.17,.26,.15),terrain);
   float road=1.-smoothstep(.13,.17,abs(p.y+.16*sin(p.x*4.)));
   surface=mix(surface,vec3(.045,.055,.065)+detail*.025,road);
   float edge=1.-smoothstep(.004,.016,abs(abs(p.y+.16*sin(p.x*4.))-.115));
   surface=mix(surface,uColor*.85,edge*.85);
   float lane=(1.-smoothstep(.008,.018,abs(p.y+.16*sin(p.x*4.))))*step(.48,fract(atan(p.z,p.x)*8.));
   surface=mix(surface,vec3(.8,.84,.76),lane*.82);
   float finish=road*(1.-smoothstep(.05,.085,abs(p.x-.38)))*step(0.,p.z);
   float checks=mod(floor(p.y*36.)+floor(p.x*36.),2.);
   surface=mix(surface,mix(vec3(.06),vec3(.86,.89,.8),checks),finish);
  }
  surface*=.06+day*.98;surface+=uColor*rim*(.32+day*.58+uHover*.35);
  float oceanSpec=pow(max(0.,dot(reflect(-normalize(vec3(-.9,.45,.48)),n),view)),30.);
  if(uKind<1.5)surface+=vec3(.28,.45,.62)*oceanSpec*(1.-smoothstep(.48,.54,terrain))*.32;
 }
 gl_FragColor=vec4(surface,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;

function glowTexture(){
 const c=document.createElement('canvas');c.width=c.height=128;const x=c.getContext('2d');
 const g=x.createRadialGradient(64,64,0,64,64,64);g.addColorStop(0,'#ffffff');g.addColorStop(.16,'#ffffffc8');g.addColorStop(.4,'#ffffff28');g.addColorStop(1,'#ffffff00');x.fillStyle=g;x.fillRect(0,0,128,128);return new THREE.CanvasTexture(c);
}
function nebulaTexture(){
 const c=document.createElement('canvas');c.width=1024;c.height=512;const ctx=c.getContext('2d');
 const clouds=[
  {x:260,y:175,r:270,color:'rgba(42,84,168,.24)'},
  {x:765,y:190,r:290,color:'rgba(104,64,174,.20)'},
  {x:540,y:345,r:250,color:'rgba(28,108,148,.18)'},
  {x:680,y:120,r:210,color:'rgba(218,168,104,.12)'},
  {x:180,y:340,r:220,color:'rgba(76,52,148,.16)'},
 ];
 for(const cloud of clouds){
  const g=ctx.createRadialGradient(cloud.x,cloud.y,0,cloud.x,cloud.y,cloud.r);
  g.addColorStop(0,cloud.color);
  g.addColorStop(.52,cloud.color.replace(/[\d.]+\)$/, '0.06)'));
  g.addColorStop(1,'rgba(4,7,16,0)');
  ctx.fillStyle=g;
  ctx.fillRect(cloud.x-cloud.r,cloud.y-cloud.r,cloud.r*2,cloud.r*2);
 }
 return new THREE.CanvasTexture(c);
}

/** Releases shared GPU resources once, including CanvasTextures. */
export function disposeScene(scene){
 const geometries=new Set(),materials=new Set(),textures=new Set();
 scene.traverse(object=>{
  if(object.geometry)geometries.add(object.geometry);
  for(const material of (Array.isArray(object.material)?object.material:[object.material]).filter(Boolean)){
   materials.add(material);
   for(const value of Object.values(material))if(value?.isTexture)textures.add(value);
   for(const uniform of Object.values(material.uniforms||{}))if(uniform.value?.isTexture)textures.add(uniform.value);
  }
 });
 textures.forEach(t=>t.dispose());materials.forEach(m=>m.dispose());geometries.forEach(g=>g.dispose());scene.clear();
}

function setLinePoints(line, pts){
 const arr=line.geometry.attributes.position.array;
 for(let i=0;i<pts.length;i++){
  const idx=i*3;
  arr[idx]=pts[i][0];arr[idx+1]=pts[i][1];arr[idx+2]=pts[i][2];
 }
 line.geometry.attributes.position.needsUpdate=true;
 line.geometry.computeBoundingSphere();
}

export function createUniverseScene(canvas,{worlds,economy=false,onContextLost=()=>{}}){
 const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(44,1,.1,240),raycaster=new THREE.Raycaster();
 let renderer,disposed=false,width=1,height=1,mobile=false,selected='home',hovered=null,adaptiveRatio=economy?1:1.6;
 let targetPx=0,targetPy=0,curPx=0,curPy=0;
 const planets=[],pickable=[],orbitRings=[],temp=new THREE.Vector3(),tetherA=new THREE.Vector3(),tetherB=new THREE.Vector3();
 let selection,selectionOuter,stars,eclipticDust,nebula,tether,tetherPos,activeOrbitLine,astrolabeTicks,astrolabeAxes;
 const RING_SEGMENTS=144;
 const lost=e=>{e.preventDefault();onContextLost();};
 try{
  // Renderer owns the FIRST context creation. No getContext feature probe.
  renderer=new THREE.WebGLRenderer({canvas,antialias:false,alpha:true,powerPreference:'low-power'});
  renderer.setPixelRatio(Math.min(devicePixelRatio||1,adaptiveRatio));renderer.setClearColor(0x040710,0);
  renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.28;
  const glowMap=glowTexture();
  nebula=new THREE.Mesh(new THREE.PlaneGeometry(96,52),new THREE.MeshBasicMaterial({map:nebulaTexture(),transparent:true,opacity:.62,depthWrite:false}));nebula.position.set(0,0,-34);scene.add(nebula);

  // Rich multi-spectral twinkling starfield
  const starCount=2100,positions=new Float32Array(starCount*3),colors=new Float32Array(starCount*3),sizes=new Float32Array(starCount),phases=new Float32Array(starCount);
  for(let i=0;i<starCount;i++){
   const a=i*2.399963,r=3.5+Math.sqrt(i/starCount)*74;positions.set([Math.cos(a)*r,Math.sin(a)*r*.65,-10-(i*13%68)],i*3);
   const color=new THREE.Color(i%9===0?'#f0cfa0':i%4===0?'#8ec0ff':i%11===0?'#c7b8f6':'#eef3fc');color.multiplyScalar(.38+(i%11)/14);colors.set([color.r,color.g,color.b],i*3);sizes[i]=i%31===0?3.4:1.05+(i%7)*.16;phases[i]=(i*1.6180339)%6.283185;
  }
  const starGeometry=new THREE.BufferGeometry();starGeometry.setAttribute('position',new THREE.BufferAttribute(positions,3));starGeometry.setAttribute('color',new THREE.BufferAttribute(colors,3));starGeometry.setAttribute('size',new THREE.BufferAttribute(sizes,1));starGeometry.setAttribute('aPhase',new THREE.BufferAttribute(phases,1));
  stars=new THREE.Points(starGeometry,new THREE.ShaderMaterial({vertexColors:true,transparent:true,depthWrite:false,uniforms:{uRatio:{value:1},uTime:{value:0}},vertexShader:'attribute float size;attribute float aPhase;varying vec3 vColor;varying float vTwinkle;uniform float uRatio;uniform float uTime;void main(){vColor=color;vTwinkle=.7+.3*sin(uTime*1.3+aPhase);vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=size*uRatio*(.88+.16*vTwinkle);}',fragmentShader:'varying vec3 vColor;varying float vTwinkle;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(vColor,(1.-smoothstep(.08,1.,d))*.94*vTwinkle);}'}));scene.add(stars);

  // Subtle orbiting ecliptic dust particles for true orbital depth
  const dustCount=220,dustPos=new Float32Array(dustCount*3),dustCol=new Float32Array(dustCount*3);
  for(let i=0;i<dustCount;i++){
   const shell=ORBIT_SHELLS_DESKTOP[i%ORBIT_SHELLS_DESKTOP.length]+((i*17%100)/100-.5)*.45;
   const pt=computeOrbitalPosition(shell,(i*137.508)%360,ORBIT_TILT_DESKTOP);
   dustPos.set(pt,i*3);
   const c=new THREE.Color(i%3===0?'#e8c68e':'#8bb8ef').multiplyScalar(.45);
   dustCol.set([c.r,c.g,c.b],i*3);
  }
  const dustGeom=new THREE.BufferGeometry();dustGeom.setAttribute('position',new THREE.BufferAttribute(dustPos,3));dustGeom.setAttribute('color',new THREE.BufferAttribute(dustCol,3));
  eclipticDust=new THREE.Points(dustGeom,new THREE.PointsMaterial({size:.075,vertexColors:true,transparent:true,opacity:.48,depthWrite:false,blending:THREE.AdditiveBlending}));
  scene.add(eclipticDust);

  // 3 structured concentric orbital shells + 1 outer astrolabe calibration ring
  const shellColors=[0xe8c68e,0x8cbdf5,0x7aaae8,0xe8c68e];
  const shellOpacities=[.34,.28,.24,.15];
  for(let j=0;j<4;j++){
   const geom=new THREE.BufferGeometry();
   geom.setAttribute('position',new THREE.BufferAttribute(new Float32Array((RING_SEGMENTS+1)*3),3));
   const mat=new THREE.LineBasicMaterial({color:shellColors[j],transparent:true,opacity:shellOpacities[j],depthWrite:false});
   const line=new THREE.Line(geom,mat);
   orbitRings.push(line);
   scene.add(line);
  }

  // Astrolabe calibration ticks (36 radial degree markers along outer reference ring)
  const tickGeom=new THREE.BufferGeometry();
  tickGeom.setAttribute('position',new THREE.BufferAttribute(new Float32Array(36*2*3),3));
  astrolabeTicks=new THREE.LineSegments(tickGeom,new THREE.LineBasicMaterial({color:0xe8c68e,transparent:true,opacity:.32,depthWrite:false}));
  scene.add(astrolabeTicks);

  // Faint celestial cardinal axes through H3H Core
  const axesGeom=new THREE.BufferGeometry();
  axesGeom.setAttribute('position',new THREE.BufferAttribute(new Float32Array(4*3),3));
  astrolabeAxes=new THREE.LineSegments(axesGeom,new THREE.LineBasicMaterial({color:0x7694bf,transparent:true,opacity:.11,depthWrite:false}));
  scene.add(astrolabeAxes);

  // Highlighted active-world orbital ring (illuminates in selected world's spectral color)
  const activeGeom=new THREE.BufferGeometry();
  activeGeom.setAttribute('position',new THREE.BufferAttribute(new Float32Array((RING_SEGMENTS+1)*3),3));
  activeOrbitLine=new THREE.Line(activeGeom,new THREE.LineBasicMaterial({color:'#f4c68b',transparent:true,opacity:0,depthWrite:false,blending:THREE.AdditiveBlending}));
  scene.add(activeOrbitLine);

  // Radial tether connecting H3H Core to the selected planet
  tetherPos=new Float32Array(6);
  const tetherGeom=new THREE.BufferGeometry();tetherGeom.setAttribute('position',new THREE.BufferAttribute(tetherPos,3));
  tether=new THREE.Line(tetherGeom,new THREE.LineBasicMaterial({color:'#f4c68b',transparent:true,opacity:0,depthWrite:false,blending:THREE.AdditiveBlending}));
  scene.add(tether);

  const kinds=['star','ocean','alien','forest','rock','gas','circuit'];
  for(const world of worlds){
   const group=new THREE.Group();group.position.set(...world.pos);scene.add(group);
   const material=new THREE.ShaderMaterial({vertexShader:vertex,fragmentShader:fragment,uniforms:{uSeed:{value:world.seed},uKind:{value:kinds.indexOf(world.kind)},uRadius:{value:world.radius},uTime:{value:0},uColor:{value:new THREE.Color(world.color)},uHover:{value:0}}});
   const mesh=new THREE.Mesh(new THREE.SphereGeometry(world.radius,48,32),material);mesh.rotation.z=world.kind==='gas'?.19:-.12;mesh.rotation.y=world.seed;mesh.userData.world=world.id;group.add(mesh);pickable.push(mesh);
   const atmosphere=new THREE.Sprite(new THREE.SpriteMaterial({map:glowMap,color:world.color,transparent:true,opacity:world.kind==='star'?.28:.095,depthWrite:false,blending:THREE.AdditiveBlending}));atmosphere.scale.setScalar(world.radius*(world.kind==='star'?6.4:3.45));group.add(atmosphere);
   let orbiter=null,corona=null,ring=null;
   if(world.kind==='star'){
    corona=new THREE.Mesh(new THREE.RingGeometry(world.radius*1.32,world.radius*1.36,96),new THREE.MeshBasicMaterial({color:'#f6d5a2',transparent:true,opacity:.28,side:THREE.DoubleSide,depthWrite:false,blending:THREE.AdditiveBlending}));
    corona.rotation.x=1.08;corona.rotation.y=.18;group.add(corona);
   }
   if(world.kind==='gas'){
    ring=new THREE.Mesh(new THREE.RingGeometry(world.radius*1.35,world.radius*2.05,100),new THREE.ShaderMaterial({side:THREE.DoubleSide,transparent:true,depthWrite:false,uniforms:{uColor:{value:new THREE.Color('#d7c7b5')},uRadius:{value:world.radius}},vertexShader:'varying vec3 vPos;void main(){vPos=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'uniform vec3 uColor;uniform float uRadius;varying vec3 vPos;void main(){float r=length(vPos.xy)/uRadius;float bands=.35+.65*pow(.5+.5*sin(r*110.),2.);float edge=smoothstep(1.35,1.43,r)*(1.-smoothstep(1.97,2.05,r));float gap=smoothstep(.0,.02,abs(r-1.76));gl_FragColor=vec4(uColor*(.7+.3*sin(r*35.)),edge*bands*.62*gap);}'}));ring.rotation.set(.92,-.24,-.26);group.add(ring);
   }
   if(world.kind==='ocean'){
    orbiter=new THREE.Group();
    const moon=new THREE.Mesh(new THREE.SphereGeometry(.15,16,12),new THREE.MeshBasicMaterial({color:'#a9bbd4'}));moon.position.set(1.65,.6,-.45);orbiter.add(moon);
    group.add(orbiter);
   }
   if(world.kind==='rock'){
    orbiter=new THREE.Group();
    const probe=new THREE.Mesh(new THREE.OctahedronGeometry(.08,0),new THREE.MeshBasicMaterial({color:'#f3c4a7'}));probe.position.set(1.18,.3,.2);orbiter.add(probe);
    group.add(orbiter);
   }
   planets.push({world,group,mesh,atmosphere,orbiter,corona,ring});
  }
  selection=new THREE.Mesh(new THREE.RingGeometry(1.32,1.348,96),new THREE.MeshBasicMaterial({color:'#f4c68b',transparent:true,opacity:.68,side:THREE.DoubleSide,depthWrite:false}));scene.add(selection);
  const dot=new THREE.Mesh(new THREE.SphereGeometry(.05,8,6),new THREE.MeshBasicMaterial({color:'#f4c68b'}));dot.position.set(1.335,0,0);selection.add(dot);
  selectionOuter=new THREE.Mesh(new THREE.RingGeometry(1.48,1.498,96,1,0,Math.PI*1.35),new THREE.MeshBasicMaterial({color:'#f4c68b',transparent:true,opacity:.32,side:THREE.DoubleSide,depthWrite:false}));selection.add(selectionOuter);
  canvas.addEventListener('webglcontextlost',lost);
 }catch(error){disposeScene(scene);renderer?.dispose();renderer?.forceContextLoss();throw error;}

 function rebuildOrbits(){
  const tilt=mobile?ORBIT_TILT_MOBILE:ORBIT_TILT_DESKTOP;
  const shells=mobile?ORBIT_SHELLS_MOBILE:ORBIT_SHELLS_DESKTOP;
  const outerRef=shells[shells.length-1]+(mobile?.68:.85);
  const radii=[...shells,outerRef];
  for(let j=0;j<orbitRings.length;j++){
   setLinePoints(orbitRings[j],buildOrbitRingPoints(radii[j],tilt,RING_SEGMENTS));
  }
  const tickArr=astrolabeTicks.geometry.attributes.position.array;
  for(let i=0;i<36;i++){
   const angle=i*10;
   const len=i%9===0?.34:i%3===0?.20:.11;
   const a=computeOrbitalPosition(outerRef-len*.5,angle,tilt);
   const b=computeOrbitalPosition(outerRef+len*.5,angle,tilt);
   const idx=i*6;
   tickArr[idx]=a[0];tickArr[idx+1]=a[1];tickArr[idx+2]=a[2];
   tickArr[idx+3]=b[0];tickArr[idx+4]=b[1];tickArr[idx+5]=b[2];
  }
  astrolabeTicks.geometry.attributes.position.needsUpdate=true;
  astrolabeTicks.geometry.computeBoundingSphere();

  const axArr=astrolabeAxes.geometry.attributes.position.array;
  const e0=computeOrbitalPosition(outerRef,0,tilt),e180=computeOrbitalPosition(outerRef,180,tilt);
  const e90=computeOrbitalPosition(outerRef,90,tilt),e270=computeOrbitalPosition(outerRef,270,tilt);
  axArr.set([...e0,...e180,...e90,...e270]);
  astrolabeAxes.geometry.attributes.position.needsUpdate=true;
  astrolabeAxes.geometry.computeBoundingSphere();
 }

 function updateActiveOrbitAndTether(){
  const home=planets.find(p=>p.world.id==='home'),focus=planets.find(p=>p.world.id===selected);
  if(!home||!focus||selected==='home'){
   tether.material.opacity=0;
   activeOrbitLine.material.opacity=0;
   return;
  }
  const tilt=mobile?ORBIT_TILT_MOBILE:ORBIT_TILT_DESKTOP;
  const r=mobile?focus.world.mobileOrbit:focus.world.orbit;
  if(r){
   setLinePoints(activeOrbitLine,buildOrbitRingPoints(r,tilt,RING_SEGMENTS));
   activeOrbitLine.material.color.set(focus.world.color);
   activeOrbitLine.material.opacity=.62;
  }else{
   activeOrbitLine.material.opacity=0;
  }
  tetherA.copy(home.group.position);tetherB.copy(focus.group.position);
  tetherPos[0]=tetherA.x;tetherPos[1]=tetherA.y;tetherPos[2]=tetherA.z;
  tetherPos[3]=tetherB.x;tetherPos[4]=tetherB.y;tetherPos[5]=tetherB.z;
  tether.geometry.attributes.position.needsUpdate=true;
  tether.material.color.set(focus.world.color);
  tether.material.opacity=.34;
 }

 const api={
  resize(w,h){width=Math.max(1,w);height=Math.max(1,h);mobile=w<600;camera.aspect=width/height;camera.updateProjectionMatrix();renderer.setSize(width,height,false);planets.forEach(p=>p.group.position.set(...(mobile?p.world.mobile:p.world.pos)));rebuildOrbits();updateActiveOrbitAndTether();},
  position(id){return (mobile?worlds.find(w=>w.id===id).mobile:worlds.find(w=>w.id===id).pos);},
  select(id){selected=id;const color=worlds.find(w=>w.id===id).color;selection.material.color.set(color);selectionOuter.material.color.set(color);selection.children[0].material.color.set(color);updateActiveOrbitAndTether();},
  hover(id){hovered=id;},
  setParallax(px,py){targetPx=px;targetPy=py;},
  quality(eco){economy=eco;adaptiveRatio=eco?1:1.6;renderer.setPixelRatio(Math.min(devicePixelRatio||1,adaptiveRatio));stars.geometry.setDrawRange(0,eco?900:2100);stars.material.uniforms.uRatio.value=Math.min(devicePixelRatio||1,adaptiveRatio);},
  adapt(){if(economy||adaptiveRatio<=1)return;adaptiveRatio=Math.max(1,adaptiveRatio-.15);renderer.setPixelRatio(Math.min(devicePixelRatio||1,adaptiveRatio));stars.material.uniforms.uRatio.value=Math.min(devicePixelRatio||1,adaptiveRatio);},
  render(rig,time,animated){
   const c=rig.current;
   if(animated){curPx+=(targetPx-curPx)*.06;curPy+=(targetPy-curPy)*.06;}else{curPx=0;curPy=0;}
   const yaw=c.yaw+curPx*.052,pitch=c.pitch+curPy*.038;
   camera.position.set(c.x+c.radius*Math.sin(yaw)*Math.cos(pitch),c.y+c.radius*Math.sin(pitch),c.z+c.radius*Math.cos(yaw)*Math.cos(pitch));camera.lookAt(c.x,c.y,c.z);camera.updateMatrixWorld();
   stars.material.uniforms.uTime.value=animated?time:0;
   if(animated&&eclipticDust)eclipticDust.rotation.z=time*.008;
   for(const p of planets){
    p.mesh.material.uniforms.uTime.value=time;p.mesh.material.uniforms.uHover.value=p.world.id===hovered?1:0;
    if(animated){
     p.mesh.rotation.y=p.world.seed+time*(p.world.kind==='star'?.025:.035);
     if(p.orbiter)p.orbiter.rotation.y=time*(p.world.kind==='ocean'?.26:.42);
     if(p.corona)p.corona.rotation.z=time*.09;
    }
    p.atmosphere.material.opacity=p.world.kind==='star'?.28:p.world.id===hovered?.20:p.world.id===selected?.14:.095;
   }
   const focus=planets.find(p=>p.world.id===selected);selection.position.copy(focus.group.position);selection.quaternion.copy(camera.quaternion);selection.scale.setScalar(focus.world.radius);selection.rotateZ(animated?time*.16:0);
   selectionOuter.rotation.z=animated?-time*.32:0;
   renderer.render(scene,camera);
  },
  project(id){const p=planets.find(p=>p.world.id===id);temp.copy(p.group.position);temp.y-=p.world.radius+.38;temp.project(camera);return{x:(temp.x+1)*width/2,y:(1-temp.y)*height/2,depth:temp.z};},
  pick(x,y){raycaster.setFromCamera(new THREE.Vector2(x/width*2-1,1-y/height*2),camera);return raycaster.intersectObjects(pickable,false)[0]?.object.userData.world||null;},
  dispose(){if(disposed)return;disposed=true;canvas.removeEventListener('webglcontextlost',lost);disposeScene(scene);renderer.dispose();renderer.forceContextLoss();},
 };
 api.quality(economy);return api;
}
