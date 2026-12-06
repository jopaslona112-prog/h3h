import * as THREE from './vendor/three.module.js';
import {WORLD, ZONES, COSMETICS, SKILLS, ENEMIES, LANDMARKS} from './config.mjs';
import {delta, length} from './engine.mjs';

const noiseGLSL = `
float hash(vec3 p){p=fract(p*.3183099+vec3(.13,.27,.41));p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float noise(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){float v=0.,a=.5;for(int i=0;i<5;i++){v+=a*noise(p);p=p*2.07+1.8;a*=.5;}return v;}`;
const sphereVertex = `varying vec3 vPos;varying vec3 vNormal;varying vec3 vView;void main(){vPos=position;vec4 mv=modelViewMatrix*vec4(position,1.);vView=-mv.xyz;vNormal=normalize(normalMatrix*normal);gl_Position=projectionMatrix*mv;}`;
const pointVertex = `attribute float aSize;attribute float aFade;varying vec3 vColor;varying float vFade;void main(){vColor=color;vFade=aFade;vec4 mv=modelViewMatrix*vec4(position,1.);gl_PointSize=clamp(aSize*(260./max(2.,-mv.z)),1.,110.);gl_Position=projectionMatrix*mv;}`;
const pointFragment = `varying vec3 vColor;varying float vFade;void main(){float r=length(gl_PointCoord-.5)*2.;if(r>1.)discard;float a=exp(-r*r*5.)*(1.-smoothstep(.7,1.,r))*vFade;gl_FragColor=vec4(vColor,a);}`;
function makePoints(count) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(count * 3), 3).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute('aSize', new THREE.BufferAttribute(new Float32Array(count), 1).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute('aFade', new THREE.BufferAttribute(new Float32Array(count).fill(1), 1).setUsage(THREE.DynamicDrawUsage));
  const material = new THREE.ShaderMaterial({vertexShader: pointVertex, fragmentShader: pointFragment, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending});
  const points = new THREE.Points(geometry, material); points.frustumCulled = false; return points;
}
export class CosmicRenderer {
  constructor(canvas, world) {
    this.canvas = canvas; this.world = world;
    this.renderer = new THREE.WebGLRenderer({canvas, antialias: true, alpha: false, powerPreference: 'high-performance'});
    this.renderer.outputColorSpace = THREE.SRGBColorSpace; this.renderer.toneMapping = THREE.ACESFilmicToneMapping; this.renderer.toneMappingExposure = 1.3;
    this.scene = new THREE.Scene(); this.scene.fog = new THREE.FogExp2(ZONES[world.zone].fog, .0028);
    this.camera = new THREE.PerspectiveCamera(62, 1, .1, 1300);
    this.clock = 0; this.width = 600; this.height = 540; this.calm = false; this.quality = 'auto'; this.qualityRatio = Math.min(devicePixelRatio || 1, 1.7); this.effects = []; this.lastSkin = ''; this.collectPulse = 0; this.hurtPulse = 0; this.shieldPulse = 0;
    this.tmp = new THREE.Object3D(); this.vec = new THREE.Vector3(); this.zoneColor = new THREE.Color(ZONES[world.zone].color); this.fogColor = new THREE.Color(ZONES[world.zone].fog); this.nebulaColor = new THREE.Color(ZONES[world.zone].nebula);
    this.scene.add(new THREE.AmbientLight(0xa1b6d8, 1.4));
    const key = new THREE.DirectionalLight(0xc4e9ff, 3); key.position.set(-15, 24, 14); this.scene.add(key);
    const rim = new THREE.DirectionalLight(0x9e77ff, 2); rim.position.set(15, -3, -12); this.scene.add(rim);
    this.createSky(); this.createPlayer(); this.createWorldMeshes(); this.resize();
  }
  createSky() {
    const skyMat = new THREE.ShaderMaterial({side: THREE.BackSide, depthWrite: false, uniforms: {uTime: {value: 0}, uBase: {value: this.fogColor}, uNebula: {value: this.nebulaColor}}, vertexShader: 'varying vec3 vPos;void main(){vPos=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec3 vPos;uniform float uTime;uniform vec3 uBase;uniform vec3 uNebula;${noiseGLSL}void main(){vec3 n=normalize(vPos);float cloud=fbm(n*4.+vec3(uTime*.003,0,0));float fil=fbm(n*11.+cloud*3.);float belt=pow(max(0.,1.-abs(n.y+.14*sin(n.x*4.))*.95),5.);vec3 col=uBase*.55+uNebula*(smoothstep(.38,.78,cloud)*.36+pow(fil,4.)*belt*.5);gl_FragColor=vec4(col,1.);}`});
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(1000, 32, 18), skyMat); this.sky.renderOrder = -10; this.scene.add(this.sky);
    this.stars = makePoints(2100); const a = this.stars.geometry.attributes;
    for (let i = 0; i < 2100; i++) { const u = Math.random() * Math.PI * 2, v = Math.acos(2 * Math.random() - 1), r = 350 + Math.random() * 550; a.position.setXYZ(i, Math.sin(v) * Math.cos(u) * r, Math.cos(v) * r, Math.sin(v) * Math.sin(u) * r); const c = new THREE.Color().setHSL(.5 + Math.random() * .22, .15, .5 + Math.random() * .45); a.color.setXYZ(i, c.r, c.g, c.b); a.aSize.setX(i, 2 + Math.random() * 6); }
    this.scene.add(this.stars);
  }
  createPlayer() {
    this.planet = new THREE.Group(); this.scene.add(this.planet);
    this.planetMat = new THREE.ShaderMaterial({uniforms: {uTime: {value: 0}, uColor: {value: new THREE.Color('#60cfd1')}, uFlash: {value: 0}, uCollect: {value: 0}, uPattern: {value:0}}, vertexShader: sphereVertex, fragmentShader: `varying vec3 vPos;varying vec3 vNormal;varying vec3 vView;uniform vec3 uColor;uniform float uTime;uniform float uFlash;uniform float uCollect;uniform float uPattern;${noiseGLSL}void main(){vec3 n=normalize(vNormal),view=normalize(vView);float land=fbm(vPos*3.+vec3(0,uTime*.012,0));float cloud=fbm(vPos*6.+vec3(uTime*.018,0,0));float light=max(.12,dot(n,normalize(vec3(-.6,.8,.7))));float rim=pow(1.-max(0.,dot(n,view)),2.8);vec3 deep=uColor*.22;vec3 surface=mix(deep,uColor,smoothstep(.42,.62,land));surface=mix(surface,vec3(.62,.81,.87),smoothstep(.66,.82,cloud)*.65);float pattern=uPattern;
if(pattern>.5&&pattern<1.5){float cracks=1.-smoothstep(.018,.08,abs(land-.51));surface=uColor*.06+uColor*cracks*1.8;}
else if(pattern<2.5&&pattern>1.5){float facets=abs(sin(vPos.x*17.+vPos.y*12.))*abs(sin(vPos.z*19.-vPos.y*8.));surface=mix(uColor*.5,vec3(.85,.97,1.),facets*.7+land*.3);}
else if(pattern<3.5&&pattern>2.5){float bands=sin(vPos.y*28.+land*6.);surface=mix(uColor*.3,uColor*1.25,bands*.5+.5);}
else if(pattern<4.5&&pattern>3.5){float pits=smoothstep(.45,.66,noise(vPos*18.));surface=uColor*(.3+land*.4+pits*.4);}
else if(pattern<5.5&&pattern>4.5){float veins=1.-smoothstep(.012,.035,abs(cloud-.5));surface=uColor*.07+uColor*veins*.8;}
else if(pattern<6.5&&pattern>5.5){float ribbons=pow(.5+.5*sin(vPos.y*13.+land*15.+uTime*.15),7.);surface=uColor*.1+mix(uColor,vec3(.5,.3,1.),vPos.y*.5+.5)*ribbons;}
else if(pattern<7.5&&pattern>6.5){float dunes=sin((vPos.y+land*.2)*48.);surface=uColor*(.45+.2*dunes+land*.5);}
else if(pattern<8.5&&pattern>7.5){surface=mix(uColor,vec3(.4,.85,.9),.5+.5*sin(land*12.+vPos.y*4.+uTime*.06))*(.7+cloud*.4);}
else if(pattern<9.5&&pattern>8.5){surface=mix(uColor*.12,uColor*1.4,smoothstep(.3,.72,cloud));surface+=vec3(.8,.65,1.)*pow(noise(vPos*85.),25.)*2.;}
else if(pattern>9.5&&pattern<10.5){float seam=1.-smoothstep(.02,.07,abs(land-.5));surface=vec3(.03,.025,.045)+uColor*seam*1.4;}
else if(pattern<11.5&&pattern>10.5){float arc=pow(.5+.5*sin(vPos.y*9.+land*5.),12.);surface=uColor*.025+uColor*arc*.9;}
else if(pattern<12.5&&pattern>11.5){surface=mix(vec3(.025,.12,.19),uColor,smoothstep(.4,.58,land));surface+=vec3(.6)*smoothstep(.65,.8,cloud)*.45;}
else if(pattern<13.5&&pattern>12.5){float bolt=1.-smoothstep(.015,.04,abs(cloud+.02*sin(uTime*.8+vPos.y*15.)-.5));surface=uColor*.08+vec3(.7,.82,1.)*bolt;}
else if(pattern<14.5&&pattern>13.5){float strata=.5+.5*sin(vPos.y*32.+land*10.);surface=mix(uColor*.15,uColor*1.15,strata)*(.6+cloud*.5);}
else if(pattern<15.5&&pattern>14.5){float veins=pow(.5+.5*sin(vPos.y*9.+land*18.),5.);surface=mix(uColor,vec3(.09,.11,.15),veins*.85);}
else if(pattern<16.5&&pattern>15.5){float lines=max(pow(abs(sin(vPos.x*20.)),25.),pow(abs(sin(vPos.y*20.)),25.));surface=uColor*(.06+lines*.8)*(.8+.2*sin(uTime*.5+vPos.z*5.));}
else if(pattern<17.5&&pattern>16.5){surface=mix(uColor*.3,vec3(.96,.79,.86),smoothstep(.3,.7,cloud));surface*=.7+land*.4;}
else if(pattern>17.5){float spiral=.5+.5*sin(atan(vPos.x,vPos.z)*5.+vPos.y*16.+land*6.-uTime*.13);surface=mix(uColor*.025,uColor*1.2,pow(spiral,3.));}

vec3 col=surface*(.35+light*.9)+uColor*rim*.75+uFlash*vec3(.3,.08,.025)+uCollect*uColor*.3;gl_FragColor=vec4(col,1.);}`});
    this.globe = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), this.planetMat); this.planet.add(this.globe);
    this.atmosphere = new THREE.Mesh(new THREE.SphereGeometry(1.08, 32, 24), new THREE.ShaderMaterial({uniforms: {uColor: {value: new THREE.Color('#67dce5')}}, vertexShader: sphereVertex, fragmentShader: 'varying vec3 vNormal;varying vec3 vView;uniform vec3 uColor;void main(){float f=pow(1.-abs(dot(normalize(vNormal),normalize(vView))),2.5);gl_FragColor=vec4(uColor,f*.4);}', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending})); this.planet.add(this.atmosphere);
    this.shield = new THREE.Mesh(new THREE.IcosahedronGeometry(1.45, 2), new THREE.MeshBasicMaterial({color: '#b9adff', wireframe: true, transparent: true, opacity: .24, depthWrite: false})); this.planet.add(this.shield);
    this.shield.material.blending = THREE.AdditiveBlending;
    this.shieldHull = new THREE.Mesh(new THREE.SphereGeometry(1.44, 28, 20), new THREE.ShaderMaterial({uniforms: {uAlpha: {value: .15}}, vertexShader: sphereVertex, fragmentShader: 'varying vec3 vNormal;varying vec3 vView;uniform float uAlpha;void main(){float f=pow(1.-abs(dot(normalize(vNormal),normalize(vView))),2.);gl_FragColor=vec4(.48,.75,1.,f*uAlpha);}', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending})); this.planet.add(this.shieldHull);
    this.rings = new THREE.Group();
    for (const [radius, width, opacity] of [[1.5, .045, .7], [1.78, .08, .28]]) { const m = new THREE.Mesh(new THREE.TorusGeometry(radius, width, 8, 100), new THREE.MeshBasicMaterial({color: '#d3b79a', transparent: true, opacity})); this.rings.add(m); }
    this.rings.rotation.x = 1.12; this.rings.rotation.y = .2; this.planet.add(this.rings);
    this.moon = new THREE.Mesh(new THREE.IcosahedronGeometry(.24, 2), new THREE.MeshStandardMaterial({color: '#bdc8e4', roughness: .82})); this.planet.add(this.moon);
    this.trailPoints = makePoints(60); this.scene.add(this.trailPoints);
  }
  createWorldMeshes() {
    this.orbMesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(.42, 1), new THREE.MeshBasicMaterial({color: '#ffffff'}), WORLD.maxOrbs); this.orbMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.orbMesh.frustumCulled = false; this.scene.add(this.orbMesh);
    this.orbGlow = makePoints(WORLD.maxOrbs); this.scene.add(this.orbGlow);
    this.asteroidMeshes = new Map();
    for (const a of this.world.asteroids) {
      const geometry = new THREE.IcosahedronGeometry(1, 1); const pos = geometry.attributes.position;
      for (let i = 0; i < pos.count; i++) { const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i); const distortion = 1 + .18 * Math.sin(x * 8 + y * 7 + z * 11 + a.seed * 12); pos.setXYZ(i, x * distortion, y * distortion, z * distortion); }
      geometry.computeVertexNormals(); const m = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({color: new THREE.Color().setHSL(.64 + a.seed * .07, .14, .25 + a.seed * .12), roughness: .96, flatShading: true, emissive: '#754d4c', emissiveIntensity: 0})); const cracks = new THREE.LineSegments(new THREE.EdgesGeometry(geometry), new THREE.LineBasicMaterial({color: '#ffd3a2', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending})); m.add(cracks);
      this.asteroidMeshes.set(a.id, m); this.scene.add(m);
    }
    this.enemyMeshes = new Map();
    for (const e of this.world.enemies) { const g = new THREE.Group(); const core = new THREE.Mesh(new THREE.OctahedronGeometry(1), new THREE.MeshStandardMaterial({color: '#b76079', emissive: '#652b41', emissiveIntensity: .7, roughness: .5})); g.add(core); for (let i = 0; i < 2; i++) { const ring = new THREE.Mesh(new THREE.TorusGeometry(1.45, .025, 5, 40), new THREE.MeshBasicMaterial({color: '#ef9e98', transparent: true, opacity: .65})); ring.rotation.x = i * 1.5 + .5; g.add(ring); } this.enemyMeshes.set(e.id, g); this.scene.add(g); }
    this.enemyWarnings = new Map();
    for (const e of this.world.enemies) {
      const warning = new THREE.Group(), color = '#ffac90';
      const ring = new THREE.Mesh(new THREE.TorusGeometry(e.radius * 1.8, .06, 6, 56), new THREE.MeshBasicMaterial({color, transparent: true, opacity: .5, depthWrite: false, blending: THREE.AdditiveBlending})); warning.add(ring);
      const end = e.radius + ENEMIES.lungeSpeed * ENEMIES.lungeTime;
      const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, e.radius), new THREE.Vector3(0, 0, end)]), new THREE.LineDashedMaterial({color, transparent: true, opacity: .5, dashSize: 1.1, gapSize: .7, depthWrite: false})); line.computeLineDistances(); warning.add(line);
      const tip = new THREE.Mesh(new THREE.TorusGeometry(1.6, .035, 5, 36), ring.material.clone()); tip.position.z = end; warning.add(tip);
      this.enemyWarnings.set(e.id, warning); this.scene.add(warning);
    }
    this.eventMeshes = new Map(); this.waveMeshes = [];
    const rippleGeometry = new THREE.RingGeometry(.96, 1, 64);
    this.ripples = Array.from({length: 16}, () => { const mesh = new THREE.Mesh(rippleGeometry, new THREE.MeshBasicMaterial({color: '#a5f8e1', transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending})); mesh.visible = false; this.scene.add(mesh); return {mesh, active: false, age: 0}; });
    const streakGeometry = new THREE.BufferGeometry(); streakGeometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(44 * 6), 3).setUsage(THREE.DynamicDrawUsage));
    this.streaks = new THREE.LineSegments(streakGeometry, new THREE.LineBasicMaterial({color: '#9bdded', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending})); this.streaks.frustumCulled = false; this.scene.add(this.streaks);
    this.particles = makePoints(600); this.scene.add(this.particles);
    this.beam = new THREE.Group();
    const beamGeometry = new THREE.CylinderGeometry(1, 1, 1, 10, 1, true);
    for (const [color, opacity] of [['#dfffff', .95], ['#7bddff', .22]]) this.beam.add(new THREE.Mesh(beamGeometry, new THREE.MeshBasicMaterial({color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending})));
    this.beam.visible = false; this.scene.add(this.beam); this.beamUntil = 0;
    this.landmarkMeshes = LANDMARKS.map(l=>{
      const g=new THREE.Group(),material=new THREE.MeshBasicMaterial({color:ZONES[l.zone].color,transparent:true,opacity:.7,depthWrite:false});
      g.add(new THREE.Mesh(new THREE.OctahedronGeometry(6,0),new THREE.MeshStandardMaterial({color:ZONES[l.zone].color,emissive:ZONES[l.zone].color,emissiveIntensity:.3,metalness:.5,roughness:.3})));
      for(let i=0;i<2;i++){const ring=new THREE.Mesh(new THREE.TorusGeometry(13+i*6,.13,5,64),material.clone());ring.rotation.x=i?1.1:0;ring.rotation.y=i*.7;g.add(ring);}
      this.scene.add(g);return g;
    });
    this.beacons = ZONES.map(z => { const g = new THREE.Group(); const ring = new THREE.Mesh(new THREE.TorusGeometry(14, .07, 5, 80), new THREE.MeshBasicMaterial({color: z.color, transparent: true, opacity: .28, depthWrite: false})); g.add(ring); ring.rotation.x = 1.3; const inner = ring.clone(); inner.scale.setScalar(.8); inner.rotation.y = 1; g.add(inner); this.scene.add(g); return g; });
  }
  setQuality(value) { this.quality = value; this.qualityRatio = value === 'low' ? 1 : value === 'high' ? Math.min(devicePixelRatio || 1, 2) : Math.min(devicePixelRatio || 1, matchMedia('(pointer: coarse)').matches ? 1.25 : 1.7); this.resize(); }
  resize() { const r = this.canvas.parentElement.getBoundingClientRect(); this.width = Math.max(1, r.width); this.height = Math.max(1, r.height); this.renderer.setPixelRatio(this.qualityRatio); this.renderer.setSize(this.width, this.height, false); this.camera.aspect = this.width / this.height; this.camera.updateProjectionMatrix(); }
  relative(position) { const d = delta(position, this.world.player.position); return new THREE.Vector3(d.x, d.y, d.z); }
  project(position) { const p = this.relative(position); p.project(this.camera); return {x: (p.x + 1) / 2 * this.width, y: (1 - p.y) / 2 * this.height, front: p.z < 1 && p.z > -1}; }
  ripple(position, color, start, end, duration = .65) {
    if (this.calm && end > 10) return;
    const r = this.ripples.find(r => !r.active) || this.ripples.reduce((a, b) => a.age / a.duration > b.age / b.duration ? a : b);
    Object.assign(r, {position: {...position}, start, end, duration, age: 0, active: true}); r.mesh.material.color.set(color);
  }
  onEvent(e) {
    const color = e.type === 'collect' ? (e.event ? '#ffe0a9' : ZONES[this.world.zone].color) : e.type === 'block' ? '#a9e8ff' : '#ffc899';
    if (e.type === 'collect') this.collectPulse = Math.min(1, this.collectPulse + .16);
    if (e.type === 'hit') { this.hurtPulse = 1; this.ripple(e.position, '#ffc199', this.world.size, this.world.size * 2.1); }
    if (e.type === 'block') { this.shieldPulse = 1; this.ripple(e.position, color, e.radius, e.radius * 1.7); }
    if (e.type === 'level') { this.collectPulse = 1; this.ripple(this.world.player.position, '#ddffc0', this.world.size, this.world.size + 12, 1.3); }
    if (['collect', 'destroy', 'impact', 'block'].includes(e.type)) {
      const count = this.calm ? 0 : Math.round((e.type === 'destroy' ? 42 : e.type === 'collect' ? 4 : 12) * (this.quality === 'low' ? .5 : 1));
      for (let i = 0; i < count; i++) {
        const speed = e.type === 'destroy' ? 24 : e.type === 'collect' ? 8 : 14;
        this.effects.push({position: {...e.position}, velocity: {x: (Math.random() - .5) * speed, y: (Math.random() - .5) * speed, z: (Math.random() - .5) * speed}, age: 0, duration: e.type === 'destroy' ? 1.25 : .5, color, size: 2 + Math.random() * (e.type === 'destroy' ? 5 : 3)});
      }
      if (this.effects.length > 550) this.effects.splice(0, this.effects.length - 550);
      if (e.type === 'destroy') this.ripple(e.position, color, e.radius * .6, e.radius * 3.8, .85);
      if (e.type === 'impact') this.ripple(e.position, '#d2faff', .25, 2.1, .3);
    }
    if (e.type === 'skill' && e.id === 'dash') this.ripple(this.world.player.position, '#b3fff0', this.world.size * 1.2, this.world.size * 2.8, .6);
    if (e.type === 'skill' && e.id === 'shield') this.shieldPulse = .7;
    if (e.type === 'laser') { this.laserFrom = e.from; this.laserTo = e.to; this.laserDirection = e.direction; this.beamUntil = this.clock + SKILLS.laser.beamDuration; }
    if (e.type === 'cosmetic') this.lastSkin = '';
  }
  draw(dt, now) {
    this.clock = now; const world = this.world, t = this.calm ? 0 : now, zone = ZONES[world.zone];
    const blend = Math.min(1, dt * .8); this.zoneColor.lerp(new THREE.Color(zone.color), blend); this.fogColor.lerp(new THREE.Color(zone.fog), blend); this.nebulaColor.lerp(new THREE.Color(zone.nebula), blend); this.scene.fog.color.copy(this.fogColor); this.sky.material.uniforms.uTime.value = t;
    const f = world.forward, right = world.right, size = world.size;
    const idle = world.mode === 'idle'; const distance = ((this.width < 650 ? 25 : 21) + size * 2.2) * (world.data.cameraZoom || 1);
    const eye = idle ? new THREE.Vector3(14, 8, 21) : new THREE.Vector3(-f.x * distance, -f.y * distance + 7 + size, -f.z * distance);
    this.camera.position.lerp(eye, idle ? .06 : Math.min(1, dt * 7));
    const look = idle ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(f.x * 23, f.y * 23 + size, f.z * 23); this.camera.lookAt(look);
    this.camera.fov += ((this.calm ? 62 : world.dashTime > 0 ? 73 : world.boosting ? 68 : 62) - this.camera.fov) * Math.min(1, dt * 5); this.camera.updateProjectionMatrix();
    this.sky.position.copy(this.camera.position); this.stars.rotation.y = t * .001;
    this.collectPulse *= Math.exp(-dt * 6); this.hurtPulse *= Math.exp(-dt * 5); this.shieldPulse *= Math.exp(-dt * 5);
    this.planet.position.y = this.calm ? 0 : Math.sin(t * .8) * .07; this.planet.scale.setScalar(size * (1 + (this.calm ? 0 : this.collectPulse * .022)));
    this.globe.rotation.y = t * .055; this.planetMat.uniforms.uTime.value = t; this.planetMat.uniforms.uFlash.value = this.calm ? 0 : this.hurtPulse; this.planetMat.uniforms.uCollect.value = this.calm ? 0 : this.collectPulse;
    const eq = world.data.equipped, skin = COSMETICS.find(c => c.id === eq.skin) || COSMETICS[0];
    this.planetMat.uniforms.uPattern.value = skin.pattern || 0; this.planetMat.uniforms.uColor.value.set(skin.color); this.atmosphere.material.uniforms.uColor.value.set(COSMETICS.find(c=>c.id===eq.aura)?.color || skin.color);
    this.atmosphere.scale.setScalar((eq.aura ? 1.18 : 1) + (this.calm ? 0 : this.collectPulse * .09 + world.flow * .025));
    this.shield.visible = this.shieldHull.visible = world.shieldTime > 0; this.shield.rotation.y = t * .22;
    const shieldFade = Math.min(1, world.shieldTime / .65), shieldPulse = this.calm ? 0 : this.shieldPulse;
    this.shield.material.opacity = (.15 + shieldPulse * .5) * shieldFade; this.shield.scale.setScalar(1 + shieldPulse * .04);
    this.shieldHull.material.uniforms.uAlpha.value = (.2 + shieldPulse * .5) * shieldFade;
    for(const ring of this.rings.children)ring.material.color.set(COSMETICS.find(c=>c.id===eq.ring)?.color || '#d3b79a');
    this.moon.material.color.set(COSMETICS.find(c=>c.id===eq.satellite)?.color || '#bdc8e4');
    this.rings.visible = !!eq.ring; this.moon.visible = !!eq.satellite;
    this.moon.position.set(Math.cos(t * .65) * 2.1, Math.sin(t * .65) * .45, Math.sin(t * .65) * 2.1);
    const glow = this.orbGlow.geometry.attributes; let count = 0;
    const col = new THREE.Color();
    for (const o of world.orbs) {
      const p = delta(o.position, world.player.position); if (length(p) > 260) continue;
      this.tmp.position.set(p.x, p.y, p.z); this.tmp.rotation.set(t * .4 + o.phase, t * .2, 0); const scale = (o.event ? 1.35 : o.kind === 'dropped' ? 1.12 : 1) * (1 + (this.calm ? 0 : (o.attraction || 0) * .28));
      this.tmp.scale.setScalar(scale); this.tmp.updateMatrix(); this.orbMesh.setMatrixAt(count, this.tmp.matrix);
      col.set(o.kind === 'heart' ? '#ffafd1' : o.kind === 'dna' ? '#c2abff' : o.event ? '#ffdfab' : o.kind === 'dropped' ? '#ffc89d' : ZONES[zoneForOrb(o.position)].color);
      this.orbMesh.setColorAt(count, col); glow.position.setXYZ(count, p.x, p.y, p.z); glow.color.setXYZ(count, col.r, col.g, col.b); glow.aSize.setX(count, (o.event ? 13 : 10) * (this.calm ? 1 : 1 + Math.sin(t * 2 + o.phase) * .08)); glow.aFade.setX(count, .55 + (o.attraction || 0) * .45); count++;
    }
    this.orbMesh.count = count; this.orbMesh.instanceMatrix.needsUpdate = true; if (this.orbMesh.instanceColor) this.orbMesh.instanceColor.needsUpdate = true; this.orbGlow.geometry.setDrawRange(0, count); for (const a of Object.values(glow)) a.needsUpdate = true;
    for (const a of world.asteroids) { const m = this.asteroidMeshes.get(a.id), p = delta(a.position, world.player.position); m.position.set(p.x, p.y, p.z); m.visible = length(p) < 280; m.scale.setScalar(a.radius); m.rotation.set(t * .03 + a.seed * 6, t * .05 + a.seed * 3, a.seed); m.material.emissiveIntensity = a.flash * 3 + (1 - a.hp / a.maxHp) * .25; m.children[0].material.opacity = (1 - a.hp / a.maxHp) * .36 + a.flash; }
    for (const e of world.enemies) {
      const m = this.enemyMeshes.get(e.id), p = delta(e.position, world.player.position), charge = e.state === 'windup' ? 1 - e.timer / ENEMIES.windup : e.state === 'lunge' ? 1 : 0;
      m.position.set(p.x, p.y, p.z); m.visible = !e.respawn && length(p) < 280; m.scale.setScalar(e.radius);
      m.rotation.y = t * .4; m.children[0].material.emissiveIntensity = .5 + charge * 1.4 + e.flash * 3; m.children[1].rotation.z = t;
      m.children[1].scale.setScalar(1 + charge * .25);
      const warning = this.enemyWarnings.get(e.id); warning.visible = m.visible && e.state === 'windup';
      if (warning.visible) { warning.position.copy(m.position); warning.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(e.direction.x, e.direction.y, e.direction.z).normalize()); for (const child of warning.children) child.material.opacity = .24 + charge * .48; warning.children[0].scale.setScalar(1.3 - charge * .3); }
    }
    for (let i = 0; i < this.beacons.length; i++) { const d = delta(ZONES[i].center, world.player.position); this.beacons[i].position.set(d.x, d.y, d.z); this.beacons[i].rotation.y = t * .03; }
    this.landmarkMeshes.forEach((m,i)=>{const l=LANDMARKS[i],p=this.relative(l.position);m.position.copy(p);m.visible=p.length()<850;m.rotation.y=t*.07;m.children[0].rotation.z=t*.09;m.children[0].material.emissiveIntensity=world.data.discoveries.includes(l.id)?.65:.25;});
    this.drawEvents(dt, t); this.drawTrail(); this.drawStreaks();
    this.beam.visible = now < this.beamUntil;
    if (this.beam.visible) {
      const from = this.relative(this.laserFrom), to = this.relative(this.laserTo), direction = to.clone().sub(from).normalize();
      from.addScaledVector(direction, Math.min(size * 1.08, from.distanceTo(to) * .4));
      const distance = from.distanceTo(to), fade = Math.max(0, (this.beamUntil - now) / SKILLS.laser.beamDuration);
      this.beam.position.copy(from).lerp(to, .5); this.beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction);
      this.beam.children.forEach((m, i) => { const width = (i ? .28 : .065) * (.65 + fade * .35); m.scale.set(width, distance, width); m.material.opacity = fade * (i ? .2 : .95); });
    }
    this.renderer.render(this.scene, this.camera);
  }
  drawStreaks() {
    const world = this.world, speed = length(world.player.velocity), strength = Math.min(1, Math.max(0, speed / world.speed - 1));
    this.streaks.visible = !this.calm && world.mode === 'playing' && strength > .08;
    if (!this.streaks.visible) return;
    this.streaks.material.opacity = strength * .2;
    const f = new THREE.Vector3(world.forward.x, world.forward.y, world.forward.z), right = new THREE.Vector3(world.right.x, 0, world.right.z), up = right.clone().cross(f), a = this.streaks.geometry.attributes.position;
    for (let i = 0; i < 44; i++) {
      const angle = i * 2.39996, radius = 11 + (i % 9) * 3.8, along = ((i * 7.91 - world.time * speed * .7) % 120 + 120) % 120 - 18;
      const p = f.clone().multiplyScalar(along).addScaledVector(right, Math.cos(angle) * radius).addScaledVector(up, Math.sin(angle) * radius);
      a.setXYZ(i * 2, p.x, p.y, p.z); p.addScaledVector(f, 1 + strength * 3.5); a.setXYZ(i * 2 + 1, p.x, p.y, p.z);
    }
    a.needsUpdate = true;
  }
  drawTrail() {
    const world = this.world, attrs = this.trailPoints.geometry.attributes; let count = 0; const trailColor=new THREE.Color(COSMETICS.find(c=>c.id===world.data.equipped.trail)?.color || '#66ccff');
    if (!this.calm && (world.data.equipped.trail || world.boosting || world.dashTime > 0)) for (let i = 0; i < world.trail.length; i++) { const p = delta(world.trail[i], world.player.position); attrs.position.setXYZ(count, p.x, p.y, p.z); attrs.color.setXYZ(count, trailColor.r, trailColor.g, trailColor.b); attrs.aSize.setX(count, 5 + i / world.trail.length * 9); attrs.aFade.setX(count, i / world.trail.length * .35); count++; }
    this.trailPoints.geometry.setDrawRange(0, count); for (const a of Object.values(attrs)) a.needsUpdate = true;
  }
  drawEvents(dt, t) {
    const world = this.world;
    for (const [id, mesh] of this.eventMeshes) if (!world.phenomena.some(e => e.id === id)) { this.scene.remove(mesh); mesh.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); }); this.eventMeshes.delete(id); }
    for (const e of world.phenomena) {
      let m = this.eventMeshes.get(e.id);
      if (!m) {
        m = new THREE.Group();
        if (e.kind === 'comet') { m.add(new THREE.Mesh(new THREE.IcosahedronGeometry(2.6, 2), new THREE.MeshBasicMaterial({color: '#ffd6a2'}))); for (let i = 0; i < 15; i++) { const trail = new THREE.Mesh(new THREE.SphereGeometry(Math.max(.15, 2.3 - i * .14), 8, 6), new THREE.MeshBasicMaterial({color: '#ffc786', transparent: true, opacity: .2 * (1 - i / 15), depthWrite: false, blending: THREE.AdditiveBlending})); trail.position.x = -i * 2.2; m.add(trail); } }
        else if(e.kind==='pulsar'){m.add(new THREE.Mesh(new THREE.IcosahedronGeometry(4,1),new THREE.MeshBasicMaterial({color:'#b5c8ff'})));const ring=new THREE.Mesh(new THREE.TorusGeometry(1,.025,5,64),new THREE.MeshBasicMaterial({color:'#99baff',transparent:true,opacity:.5,depthWrite:false}));ring.name='pulse';ring.rotation.x=Math.PI/2;m.add(ring);}
        else if(e.kind==='relic'){m.add(new THREE.Mesh(new THREE.OctahedronGeometry(5),new THREE.MeshBasicMaterial({color:'#d5bf96',wireframe:true})));const ring=new THREE.Mesh(new THREE.TorusGeometry(9,.14,5,48),new THREE.MeshBasicMaterial({color:'#c8ac7c',transparent:true,opacity:.6}));ring.rotation.x=.9;m.add(ring);}
        else if(e.kind==='rift'){for(let i=0;i<3;i++){const ring=new THREE.Mesh(new THREE.TorusGeometry(11+i*.7,.16,6,80),new THREE.MeshBasicMaterial({color:i===1?'#e8e5ff':'#9a85ed',transparent:true,opacity:.8,depthWrite:false}));ring.position.z=i*.9;m.add(ring);}}
        else if(e.kind==='bloom'){m.add(new THREE.Mesh(new THREE.IcosahedronGeometry(5,1),new THREE.MeshBasicMaterial({color:'#e8b4ef',wireframe:true,transparent:true,opacity:.55})));}
        else if(e.kind==='aurora'){for(let i=0;i<3;i++){const ring=new THREE.Mesh(new THREE.TorusGeometry(35+i*8,.2,5,72),new THREE.MeshBasicMaterial({color:i%2?'#a590ee':'#71e7bb',transparent:true,opacity:.3,depthWrite:false}));ring.rotation.x=i*.6;m.add(ring);}}
        else if (e.kind === 'shadow') { m.add(new THREE.Mesh(new THREE.IcosahedronGeometry(15, 2), new THREE.MeshBasicMaterial({color: '#3e286d', transparent: true, opacity: .15, wireframe: true, depthWrite: false}))); }
        else { const ring = new THREE.Mesh(new THREE.TorusGeometry(30, .06, 5, 90), new THREE.MeshBasicMaterial({color: '#d8b6ff', transparent: true, opacity: .5, depthWrite: false})); ring.rotation.x = 1.1; m.add(ring); }
        this.eventMeshes.set(e.id, m); this.scene.add(m);
      }
      m.visible=!e.completed;
      if(e.kind==='pulsar'){const ring=m.getObjectByName('pulse');if(ring){const phase=Math.max(0,e.age-(e.pulseAt||0))/5;ring.scale.setScalar(2+phase*68);ring.material.opacity=(1-phase)*.5;}}
      m.position.copy(this.relative(e.position)); m.rotation.y = e.kind === 'comet' ? Math.atan2(-e.velocity.z, e.velocity.x) : t * .1;
    }
    while (this.waveMeshes.length < world.waves.length) {
      const m = new THREE.Group();
      const shell = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 22), new THREE.ShaderMaterial({uniforms: {uAlpha: {value: .2}}, vertexShader: sphereVertex, fragmentShader: 'varying vec3 vNormal;varying vec3 vView;uniform float uAlpha;void main(){float f=pow(1.-abs(dot(normalize(vNormal),normalize(vView))),3.);gl_FragColor=vec4(.58,.72,1.,f*uAlpha);}', transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending})); m.add(shell);
      for (let i = 0; i < 3; i++) { const ring = new THREE.Mesh(new THREE.TorusGeometry(1, .0035, 5, 100), new THREE.MeshBasicMaterial({color: '#bdd6ff', transparent: true, opacity: .3, depthWrite: false, blending: THREE.AdditiveBlending})); ring.rotation.set(i === 1 ? Math.PI / 2 : 0, i === 2 ? Math.PI / 2 : 0, 0); m.add(ring); }
      this.waveMeshes.push(m); this.scene.add(m);
    }
    for (let i = 0; i < this.waveMeshes.length; i++) {
      const m = this.waveMeshes[i], w = world.waves[i]; m.visible = !!w;
      if (w) { m.position.copy(this.relative(w.position)); m.scale.setScalar(Math.max(.1, w.reach)); const fade = Math.sqrt(Math.max(0, 1 - w.age / SKILLS.wave.duration)); m.children[0].material.uniforms.uAlpha.value = fade * (this.calm ? .1 : .3); for (let j = 1; j < m.children.length; j++) m.children[j].material.opacity = fade * .5; }
    }
    for (const r of this.ripples) {
      if (!r.active) continue;
      r.age += dt; const progress = Math.min(1, r.age / r.duration); r.mesh.visible = progress < 1;
      r.mesh.position.copy(this.relative(r.position)); r.mesh.quaternion.copy(this.camera.quaternion); r.mesh.scale.setScalar(r.start + (r.end - r.start) * (1 - (1 - progress) ** 2));
      r.mesh.material.opacity = (1 - progress) * (this.calm ? .16 : .58); if (progress >= 1) r.active = false;
    }
    for (const e of this.effects) { e.age += dt; for (const a of ['x', 'y', 'z']) { e.position[a] += e.velocity[a] * dt; e.velocity[a] *= Math.exp(-dt * 1.5); } }
    this.effects = this.effects.filter(e => e.age < e.duration);
    const attrs = this.particles.geometry.attributes, c = new THREE.Color(); let count = 0;
    for (const e of this.effects) { const p = delta(e.position, world.player.position); c.set(e.color); attrs.position.setXYZ(count, p.x, p.y, p.z); attrs.color.setXYZ(count, c.r, c.g, c.b); attrs.aSize.setX(count, e.size); attrs.aFade.setX(count, 1 - e.age / e.duration); count++; }
    this.particles.geometry.setDrawRange(0, count); for (const a of Object.values(attrs)) a.needsUpdate = true;
  }
}
const zoneForOrb = p => p.z >= 0 ? (p.x < 0 ? 0 : 1) : (p.x >= 0 ? 2 : 3);
