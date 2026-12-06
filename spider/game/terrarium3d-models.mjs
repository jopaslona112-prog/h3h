import * as THREE from '../../cosmic/vendor/three.module.js';
import {WORLD, groundHeightAt, TERRAIN_MOSS_CUSHIONS, TERRAIN_PEBBLES} from './terrarium3d-math.mjs';
import {INTERACTIVE_PLANT_SPECS} from './interactive-plants.mjs';

function makeSeededRandom(seed = 1337) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function createProceduralEnvironment(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x0c1714);

  const skyGeo = new THREE.SphereGeometry(28, 16, 12);
  const skyMat = new THREE.MeshBasicMaterial({color: 0x1c322c, side: THREE.BackSide});
  envScene.add(new THREE.Mesh(skyGeo, skyMat));

  const panels = [
    {pos: [0, 14, 2], rot: [Math.PI / 2, 0, 0], size: [18, 12], color: 0xfff4d6},
    {pos: [-14, 7, 8], rot: [0, Math.PI / 2.5, 0], size: [12, 8], color: 0xbce4d2},
    {pos: [14, 6, -6], rot: [0, -Math.PI / 2.3, 0], size: [12, 8], color: 0x9cc0e8},
    {pos: [0, -10, 0], rot: [-Math.PI / 2, 0, 0], size: [20, 20], color: 0x16241a}
  ];
  const disposables = [skyGeo, skyMat];
  for (const p of panels) {
    const g = new THREE.PlaneGeometry(p.size[0], p.size[1]);
    const m = new THREE.MeshBasicMaterial({color: p.color, side: THREE.DoubleSide});
    const mesh = new THREE.Mesh(g, m);
    mesh.position.set(p.pos[0], p.pos[1], p.pos[2]);
    mesh.rotation.set(p.rot[0], p.rot[1], p.rot[2]);
    envScene.add(mesh);
    disposables.push(g, m);
  }

  const target = pmrem.fromScene(envScene, 0.04);
  for (const d of disposables) d.dispose();
  pmrem.dispose();
  return target;
}

export function createBackdropTexture(maxAniso = 4) {
  const w = 512, h = 256;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const q = c.getContext('2d');

  // Atmospheric misty canopy gradient (light filters through upper canopy)
  const sky = q.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#5a8370');
  sky.addColorStop(0.28, '#365848');
  sky.addColorStop(0.66, '#1e352a');
  sky.addColorStop(1, '#101d17');
  q.fillStyle = sky;
  q.fillRect(0, 0, w, h);

  // Soft sunlit canopy glow in upper-center & upper-right
  const sun = q.createRadialGradient(w * 0.56, h * 0.16, 12, w * 0.56, h * 0.22, w * 0.52);
  sun.addColorStop(0, 'rgba(235, 248, 210, 0.44)');
  sun.addColorStop(0.45, 'rgba(154, 198, 162, 0.18)');
  sun.addColorStop(1, 'rgba(20, 40, 32, 0)');
  q.fillStyle = sun;
  q.fillRect(0, 0, w, h);

  // Distant misty woodland tree trunks (depth silhouettes)
  const rand = makeSeededRandom(3108);
  for (let i = 0; i < 14; i++) {
    const tx = rand() * w;
    const tw = 10 + rand() * 24;
    const tilt = (rand() - 0.5) * 18;
    q.fillStyle = `rgba(14, 28, 22, ${0.22 + rand() * 0.26})`;
    q.beginPath();
    q.moveTo(tx - tw * 0.5, h);
    q.lineTo(tx - tw * 0.35 + tilt, 0);
    q.lineTo(tx + tw * 0.35 + tilt, 0);
    q.lineTo(tx + tw * 0.5, h);
    q.closePath();
    q.fill();
  }

  // Soft out-of-focus foliage clumps & canopy bokeh
  for (let i = 0; i < 55; i++) {
    const bx = rand() * w;
    const by = rand() * h * 0.78;
    const br = 12 + rand() * 34;
    const g = q.createRadialGradient(bx, by, 1, bx, by, br);
    const bright = rand() > 0.6;
    g.addColorStop(0, bright ? 'rgba(204, 232, 186, 0.14)' : 'rgba(18, 38, 28, 0.28)');
    g.addColorStop(1, 'rgba(18, 38, 28, 0)');
    q.fillStyle = g;
    q.beginPath();
    q.arc(bx, by, br, 0, Math.PI * 2);
    q.fill();
  }

  // Soft rising ground mist band near rear embankment
  const mist = q.createLinearGradient(0, h * 0.55, 0, h);
  mist.addColorStop(0, 'rgba(155, 198, 172, 0)');
  mist.addColorStop(0.45, 'rgba(145, 190, 165, 0.14)');
  mist.addColorStop(1, 'rgba(12, 24, 19, 0.55)');
  q.fillStyle = mist;
  q.fillRect(0, h * 0.55, w, h * 0.45);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

export function createMossTextures(maxAniso = 4) {
  const size = 512;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const c = colorCanvas.getContext('2d');

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const b = bumpCanvas.getContext('2d');

  // Rich forest humus & velvet moss base
  c.fillStyle = '#21341d';
  c.fillRect(0, 0, size, size);
  b.fillStyle = '#484848';
  b.fillRect(0, 0, size, size);

  const rand = makeSeededRandom(4021);
  // Soft layered moss cushion patches
  for (let i = 0; i < 190; i++) {
    const x = rand() * size, y = rand() * size, r = 18 + rand() * 48;
    const g = c.createRadialGradient(x, y, 2, x, y, r);
    const bright = rand() > 0.34;
    g.addColorStop(0, bright ? 'rgba(94, 136, 58, 0.62)' : 'rgba(38, 66, 33, 0.55)');
    g.addColorStop(1, 'rgba(28, 46, 24, 0)');
    c.fillStyle = g;
    c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();

    const bg = b.createRadialGradient(x, y, 2, x, y, r);
    bg.addColorStop(0, bright ? 'rgba(225,225,225,0.45)' : 'rgba(85,85,85,0.35)');
    bg.addColorStop(1, 'rgba(110,110,110,0)');
    b.fillStyle = bg;
    b.beginPath(); b.arc(x, y, r, 0, Math.PI * 2); b.fill();
  }

  // Fine velvety moss grain & soil flecks
  for (let i = 0; i < 2800; i++) {
    const x = rand() * size, y = rand() * size, r = 1.0 + rand() * 3.0;
    const pick = rand();
    c.fillStyle = pick > 0.72 ? '#8eb452' : pick > 0.30 ? '#486e33' : '#2a2117';
    c.globalAlpha = 0.32 + rand() * 0.42;
    c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();

    b.fillStyle = pick > 0.5 ? '#dedede' : '#303030';
    b.globalAlpha = 0.42;
    b.beginPath(); b.arc(x, y, r, 0, Math.PI * 2); b.fill();
  }
  c.globalAlpha = 1;
  b.globalAlpha = 1;

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(3.2, 2.2);
  map.anisotropy = maxAniso;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(3.2, 2.2);
  bumpMap.anisotropy = maxAniso;

  return {map, bumpMap};
}

export function createBarkTextures(maxAniso = 4) {
  const size = 256;
  const col = document.createElement('canvas');
  col.width = size; col.height = size;
  const c = col.getContext('2d');
  const bmp = document.createElement('canvas');
  bmp.width = size; bmp.height = size;
  const b = bmp.getContext('2d');

  c.fillStyle = '#533724';
  c.fillRect(0, 0, size, size);
  b.fillStyle = '#707070';
  b.fillRect(0, 0, size, size);

  const rand = makeSeededRandom(7731);
  for (let i = 0; i < 110; i++) {
    const x = rand() * size, w = 2 + rand() * 7;
    const dark = rand() > 0.45;
    c.fillStyle = dark ? '#331f13' : '#745034';
    c.globalAlpha = 0.4 + rand() * 0.45;
    c.fillRect(x, 0, w, size);
    b.fillStyle = dark ? '#202020' : '#e0e0e0';
    b.globalAlpha = 0.5;
    b.fillRect(x, 0, w, size);
  }
  // Subtle mossy patches clinging to bark crevices
  for (let i = 0; i < 42; i++) {
    const x = rand() * size, y = rand() * size, r = 4 + rand() * 13;
    c.fillStyle = 'rgba(78,116,48,0.45)';
    c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
  }
  c.globalAlpha = 1; b.globalAlpha = 1;

  const map = new THREE.CanvasTexture(col);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = maxAniso;

  const bumpMap = new THREE.CanvasTexture(bmp);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.anisotropy = maxAniso;
  return {map, bumpMap};
}

export function createSoftGlowTexture() {
  const c = document.createElement('canvas');
  c.width = 64; c.height = 64;
  const q = c.getContext('2d');
  const g = q.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.28, 'rgba(255,255,255,0.65)');
  g.addColorStop(0.65, 'rgba(255,255,255,0.16)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  q.fillStyle = g;
  q.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createContactShadowTexture() {
  const c = document.createElement('canvas');
  c.width = 64; c.height = 64;
  const q = c.getContext('2d');
  const g = q.createRadialGradient(32, 32, 2, 32, 32, 30);
  g.addColorStop(0, 'rgba(4,10,8,0.85)');
  g.addColorStop(0.55, 'rgba(4,10,8,0.34)');
  g.addColorStop(1, 'rgba(4,10,8,0)');
  q.fillStyle = g;
  q.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

export function createSoilProfileTexture(maxAniso = 4) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 128;
  const q = c.getContext('2d');
  const g = q.createLinearGradient(0, 0, 0, 128);
  g.addColorStop(0, '#3e5c2c');
  g.addColorStop(0.2, '#2d2318');
  g.addColorStop(0.68, '#1e1610');
  g.addColorStop(1, '#26211c');
  q.fillStyle = g;
  q.fillRect(0, 0, 256, 128);
  const rand = makeSeededRandom(919);
  for (let i = 0; i < 240; i++) {
    const x = rand() * 256, y = 24 + rand() * 100, r = 1.5 + rand() * 4.5;
    q.fillStyle = y > 92 ? (rand() > 0.5 ? '#544e46' : '#3b3732') : (rand() > 0.5 ? '#3b2b1d' : '#160f0a');
    q.beginPath(); q.ellipse(x, y, r * 1.3, r * 0.85, rand(), 0, Math.PI * 2); q.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.repeat.set(3, 1);
  tex.anisotropy = maxAniso;
  return tex;
}

export function createAbdomenTexture(species) {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 128;
  const q = c.getContext('2d');
  if (species === 'jumper') {
    q.fillStyle = '#2d2422';
    q.fillRect(0, 0, 128, 128);
    // Vivid velvety copper-orange dorsal patch & crisp cream chevrons
    const g = q.createRadialGradient(64, 56, 6, 64, 56, 48);
    g.addColorStop(0, '#f88644');
    g.addColorStop(0.65, '#d45a28');
    g.addColorStop(1, '#2c2220');
    q.fillStyle = g;
    q.fillRect(10, 10, 108, 98);
    q.fillStyle = '#fae5cc';
    q.beginPath(); q.ellipse(46, 72, 9, 5, -0.38, 0, Math.PI * 2); q.fill();
    q.beginPath(); q.ellipse(82, 72, 9, 5, 0.38, 0, Math.PI * 2); q.fill();
    q.beginPath(); q.ellipse(64, 92, 11, 5, 0, 0, Math.PI * 2); q.fill();
  } else if (species === 'weaver') {
    q.fillStyle = '#9c5220';
    q.fillRect(0, 0, 128, 128);
    const g = q.createRadialGradient(64, 62, 10, 64, 62, 58);
    g.addColorStop(0, '#eba150');
    g.addColorStop(0.7, '#a24e1e');
    g.addColorStop(1, '#4f240e');
    q.fillStyle = g;
    q.fillRect(0, 0, 128, 128);
    // Authentic European garden cross-spider dorsal cream cross
    q.fillStyle = '#fbf4e2';
    q.beginPath(); q.ellipse(64, 48, 8, 18, 0, 0, Math.PI * 2); q.fill();
    q.beginPath(); q.ellipse(64, 78, 6, 12, 0, 0, Math.PI * 2); q.fill();
    q.beginPath(); q.ellipse(48, 52, 10, 5, -0.15, 0, Math.PI * 2); q.fill();
    q.beginPath(); q.ellipse(80, 52, 10, 5, 0.15, 0, Math.PI * 2); q.fill();
  } else {
    q.fillStyle = '#332c30';
    q.fillRect(0, 0, 128, 128);
    q.strokeStyle = '#b4a18c';
    q.lineWidth = 5;
    for (let i = 0; i < 4; i++) {
      const y = 30 + i * 20;
      q.beginPath(); q.moveTo(34, y + 10); q.lineTo(64, y); q.lineTo(94, y + 10); q.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Smoothly sculpted organic mossy boulder (replaces faceted low-poly dodecahedron!)
function createOrganicBoulderGeometry(seed = 1) {
  const geo = new THREE.IcosahedronGeometry(1, 3);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const n1 = Math.sin(x * 2.4 + seed) * Math.cos(y * 2.1 - seed * 0.7) * Math.sin(z * 2.3 + seed * 1.3);
    const n2 = Math.sin(x * 5.2 - z * 4.7 + seed * 2.1) * Math.cos(y * 4.8 + x * 3.1);
    const r = 1 + n1 * 0.18 + n2 * 0.065;
    // Gently flatten underside so boulders sit naturally embedded in soil
    const yFlat = y < -0.25 ? -0.25 + (y + 0.25) * 0.45 : y;
    pos.setXYZ(i, x * r, yFlat * r * 0.88, z * r);
  }
  geo.computeVertexNormals();

  // Per-vertex natural stone-to-moss gradient on upward-facing surfaces
  const norm = geo.attributes.normal;
  const colors = new Float32Array(pos.count * 3);
  const stoneLow = new THREE.Color(0x4b5450);
  const stoneMid = new THREE.Color(0x636e66);
  const mossCap = new THREE.Color(0x557b3d);
  const tmp = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const ny = norm.getY(i);
    const py = pos.getY(i);
    const mossMix = THREE.MathUtils.clamp((ny - 0.28) * 1.45 + (py > 0.15 ? 0.12 : -0.15), 0, 1);
    tmp.copy(stoneLow).lerp(stoneMid, THREE.MathUtils.clamp((py + 0.6) * 0.75, 0, 1));
    tmp.lerp(mossCap, mossMix * 0.78);
    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geo;
}

// Multi-leaflet botanical fern frond merged into a single BufferGeometry for InstancedMesh
function createFernFrondGeometry() {
  const positions = [];
  const uvs = [];
  const indices = [];
  let vertOffset = 0;

  function addQuad(p0, p1, p2, p3) {
    positions.push(
      p0[0], p0[1], p0[2],
      p1[0], p1[1], p1[2],
      p2[0], p2[1], p2[2],
      p3[0], p3[1], p3[2]
    );
    uvs.push(0, 0, 1, 0, 1, 1, 0, 1);
    indices.push(
      vertOffset, vertOffset + 1, vertOffset + 2,
      vertOffset, vertOffset + 2, vertOffset + 3
    );
    vertOffset += 4;
  }

  const length = 2.15;
  const spineSegs = 9;
  // Curved central rachis (stem)
  for (let s = 0; s < spineSegs; s++) {
    const t0 = s / spineSegs;
    const t1 = (s + 1) / spineSegs;
    const y0 = t0 * length, z0 = t0 * t0 * 0.78;
    const y1 = t1 * length, z1 = t1 * t1 * 0.78;
    const w0 = 0.028 * (1 - t0 * 0.65);
    const w1 = 0.028 * (1 - t1 * 0.65);
    addQuad(
      [-w0, y0, z0], [w0, y0, z0],
      [w1, y1, z1], [-w1, y1, z1]
    );
  }

  // Paired angled pinnae (leaflets) fanning outward along the arched rachis
  const pairCount = 9;
  for (let p = 0; p < pairCount; p++) {
    const t = 0.14 + (p / (pairCount - 1)) * 0.78;
    const baseY = t * length;
    const baseZ = t * t * 0.78;
    // Classic fern silhouette envelope (widest in lower-middle, tapering cleanly to tip)
    const env = Math.sin(Math.pow(t, 0.78) * Math.PI);
    const pinnaLen = (0.14 + env * 0.44);
    const pinnaHalfW = 0.045 + env * 0.055;
    const slopeZ = 2 * t * 0.78;

    for (const side of [-1, 1]) {
      const tipX = side * pinnaLen;
      const tipY = baseY + pinnaLen * 0.34;
      const tipZ = baseZ + pinnaLen * 0.12 + slopeZ * 0.08;
      const midX = side * pinnaLen * 0.48;
      const midY = baseY + pinnaLen * 0.2;
      const midZ = baseZ + pinnaLen * 0.05 + 0.025;
      // Diamond-shaped tapered leaflet blade
      const b0 = [side * 0.015, baseY - pinnaHalfW * 0.35, baseZ];
      const m1 = [midX, midY - pinnaHalfW, midZ];
      const tp = [tipX, tipY, tipZ];
      const m2 = [midX, midY + pinnaHalfW, midZ];
      addQuad(b0, m1, tp, m2);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

// Helper to pack an array of 3D silk segments [[ax,ay,az, bx,by,bz], ...] into a crisp 3D cylinder InstancedMesh
function createSilkStrandsMesh(segments, radius, material) {
  const geo = new THREE.CylinderGeometry(radius, radius, 1, 5, 1, true);
  const mesh = new THREE.InstancedMesh(geo, material, segments.length);
  const dummy = new THREE.Object3D();
  const vA = new THREE.Vector3();
  const vB = new THREE.Vector3();
  const dir = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  const quat = new THREE.Quaternion();

  for (let i = 0; i < segments.length; i++) {
    const [ax, ay, az, bx, by, bz] = segments[i];
    vA.set(ax, ay, az);
    vB.set(bx, by, bz);
    dir.subVectors(vB, vA);
    const len = dir.length();
    if (len < 1e-4) continue;
    dummy.position.copy(vA).addScaledVector(dir, 0.5);
    quat.setFromUnitVectors(up, dir.normalize());
    dummy.quaternion.copy(quat);
    dummy.scale.set(1, len, 1);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
  }
  mesh.instanceMatrix.needsUpdate = true;
  mesh.computeBoundingSphere();
  return mesh;
}

export function buildVivariumCase(soilTex, backdropTex, glassMat) {
  const group = new THREE.Group();
  const W = WORLD.width, D = WORLD.depth, H = WORLD.height;

  // Sculpted dark walnut & bronze vivarium plinth base (multi-tier)
  const woodMat = new THREE.MeshStandardMaterial({color: 0x241d17, roughness: 0.58, metalness: 0.08});
  const trimMat = new THREE.MeshStandardMaterial({color: 0x27322b, roughness: 0.34, metalness: 0.72});
  const brassMat = new THREE.MeshStandardMaterial({color: 0xc2a062, roughness: 0.24, metalness: 0.88});

  const lowerPlinth = new THREE.Mesh(new THREE.BoxGeometry(W + 0.9, 0.54, D + 0.9), woodMat);
  lowerPlinth.position.y = -0.98;
  lowerPlinth.receiveShadow = true;
  group.add(lowerPlinth);

  const upperPlinth = new THREE.Mesh(new THREE.BoxGeometry(W + 0.44, 0.28, D + 0.44), trimMat);
  upperPlinth.position.y = -0.58;
  group.add(upperPlinth);

  // Visible deep soil & pebble substrate block sitting under the moss terrain
  const soilMat = new THREE.MeshStandardMaterial({map: soilTex, color: 0xffffff, roughness: 0.94, metalness: 0.0});
  const soilBox = new THREE.Mesh(new THREE.BoxGeometry(W - 0.08, 0.85, D - 0.08), soilMat);
  soilBox.position.y = -0.22;
  group.add(soilBox);

  // Dark bronze & brass vertical corner mullions
  const postGeo = new THREE.BoxGeometry(0.16, H + 0.6, 0.16);
  const capGeo = new THREE.BoxGeometry(0.24, 0.24, 0.24);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const post = new THREE.Mesh(postGeo, trimMat);
      post.position.set(sx * (W / 2 + 0.05), H / 2 - 0.15, sz * (D / 2 + 0.05));
      group.add(post);

      const bCap = new THREE.Mesh(capGeo, brassMat);
      bCap.position.set(sx * (W / 2 + 0.06), -0.44, sz * (D / 2 + 0.06));
      group.add(bCap);

      const tCap = new THREE.Mesh(capGeo, brassMat);
      tCap.position.set(sx * (W / 2 + 0.06), H + 0.14, sz * (D / 2 + 0.06));
      group.add(tCap);
    }
  }

  // Top ventilated lid perimeter beams
  const frontTopBeam = new THREE.Mesh(new THREE.BoxGeometry(W + 0.34, 0.2, 0.22), trimMat);
  frontTopBeam.position.set(0, H + 0.15, D / 2 + 0.05);
  group.add(frontTopBeam);
  const backTopBeam = frontTopBeam.clone();
  backTopBeam.position.z = -D / 2 - 0.05;
  group.add(backTopBeam);

  const sideTopGeo = new THREE.BoxGeometry(0.22, 0.2, D + 0.3);
  const leftTopBeam = new THREE.Mesh(sideTopGeo, trimMat);
  leftTopBeam.position.set(-W / 2 - 0.05, H + 0.15, 0);
  group.add(leftTopBeam);
  const rightTopBeam = leftTopBeam.clone();
  rightTopBeam.position.x = W / 2 + 0.05;
  group.add(rightTopBeam);

  // Atmospheric misty botanical backdrop panel inside the rear glass wall
  const backWallMat = new THREE.MeshBasicMaterial({map: backdropTex, color: 0xffffff});
  const backWall = new THREE.Mesh(new THREE.PlaneGeometry(W, H + 0.5), backWallMat);
  backWall.position.set(0, H / 2 - 0.05, -D / 2 + 0.02);
  group.add(backWall);

  // Subtle side & front optical glass panes (depthWrite: false so interior stays crystal crisp)
  const frontGlass = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.1, H + 0.2), glassMat);
  frontGlass.position.set(0, H / 2, D / 2 + 0.01);
  frontGlass.renderOrder = 12;
  group.add(frontGlass);

  const sideGlassGeo = new THREE.PlaneGeometry(D - 0.1, H + 0.2);
  const leftGlass = new THREE.Mesh(sideGlassGeo, glassMat);
  leftGlass.position.set(-W / 2 - 0.01, H / 2, 0);
  leftGlass.rotation.y = -Math.PI / 2;
  leftGlass.renderOrder = 12;
  group.add(leftGlass);

  const rightGlass = new THREE.Mesh(sideGlassGeo, glassMat);
  rightGlass.position.set(W / 2 + 0.01, H / 2, 0);
  rightGlass.rotation.y = Math.PI / 2;
  rightGlass.renderOrder = 12;
  group.add(rightGlass);

  return {group, backWallMat, woodMat, trimMat, brassMat};
}

export function buildTerrainAndEnvironment(mossTex, barkTex, glowTex) {
  const group = new THREE.Group();
  const rand = makeSeededRandom(2025);

  // 1. Sculpted 3D moss terrain mesh
  const terrainGeo = new THREE.PlaneGeometry(WORLD.width - 0.08, WORLD.depth - 0.08, 48, 30);
  terrainGeo.rotateX(-Math.PI / 2);
  const pos = terrainGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    pos.setY(i, groundHeightAt(x, z));
  }
  terrainGeo.computeVertexNormals();
  const terrainMat = new THREE.MeshStandardMaterial({
    map: mossTex.map,
    bumpMap: mossTex.bumpMap,
    bumpScale: 0.16,
    color: 0xffffff,
    roughness: 0.92,
    metalness: 0.0
  });
  const terrain = new THREE.Mesh(terrainGeo, terrainMat);
  terrain.receiveShadow = true;
  group.add(terrain);

  // 2. Sculpted organic mossy boulders (smooth displaced rock with mossy upper caps!)
  const rockMat = new THREE.MeshStandardMaterial({
    color: 0xd0d8d2,
    vertexColors: true,
    bumpMap: barkTex.bumpMap,
    bumpScale: 0.09,
    roughness: 0.88,
    metalness: 0.03
  });
  const boulderGeos = [
    createOrganicBoulderGeometry(1.1),
    createOrganicBoulderGeometry(2.7),
    createOrganicBoulderGeometry(4.3)
  ];
  const rockPlacements = [
    [-5.8, -2.85, 1.55, 1.05, 1.25],
    [-4.35, -3.25, 1.15, 0.82, 0.95],
    [-6.15, -0.35, 1.05, 0.68, 1.15],
    [5.75, -2.75, 1.65, 1.15, 1.32],
    [4.25, -3.35, 1.25, 0.88, 1.05],
    [5.85, 1.85, 1.12, 0.58, 0.98],
    [0.55, -3.4, 1.75, 1.08, 1.05],
    [-1.85, -3.25, 1.3, 0.82, 0.95]
  ];
  for (let i = 0; i < rockPlacements.length; i++) {
    const [rx, rz, sx, sy, sz] = rockPlacements[i];
    const rock = new THREE.Mesh(boulderGeos[i % boulderGeos.length], rockMat);
    const gy = groundHeightAt(rx, rz);
    rock.position.set(rx, gy + sy * 0.16, rz);
    rock.scale.set(sx, sy, sz);
    rock.rotation.set((rand() - 0.5) * 0.16, rand() * Math.PI * 2, (rand() - 0.5) * 0.16);
    rock.castShadow = true;
    rock.receiveShadow = true;
    group.add(rock);
  }

  // 3. Organic gnarled mossy driftwood root & anchor branch (tapered, natural, grounded)
  const barkMat = new THREE.MeshStandardMaterial({
    map: barkTex.map,
    bumpMap: barkTex.bumpMap,
    bumpScale: 0.16,
    color: 0xffffff,
    roughness: 0.88,
    metalness: 0.02
  });

  function makeTaperedBranch(points, rStart, rEnd, radialSegs = 9, tubularSegs = 22) {
    const curve = new THREE.CatmullRomCurve3(points);
    const geo = new THREE.TubeGeometry(curve, tubularSegs, 1, radialSegs, false);
    const gPos = geo.attributes.position;
    const frames = curve.computeFrenetFrames(tubularSegs, false);
    for (let i = 0; i <= tubularSegs; i++) {
      const t = i / tubularSegs;
      const center = curve.getPointAt(t);
      const rad = THREE.MathUtils.lerp(rStart, rEnd, Math.pow(t, 0.85));
      for (let j = 0; j <= radialSegs; j++) {
        const idx = i * (radialSegs + 1) + j;
        const vx = gPos.getX(idx) - center.x;
        const vy = gPos.getY(idx) - center.y;
        const vz = gPos.getZ(idx) - center.z;
        const barkRipple = 1 + Math.sin(t * 18 + j * 2.1) * 0.08;
        gPos.setXYZ(
          idx,
          center.x + vx * rad * barkRipple,
          center.y + vy * rad * barkRipple,
          center.z + vz * rad * barkRipple
        );
      }
    }
    void frames;
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, barkMat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  }

  // Main gnarled driftwood arching naturally from right-back moss to anchor the 3D orb web
  const driftwoodGroup = new THREE.Group();
  driftwoodGroup.add(
    makeTaperedBranch(
      [
        new THREE.Vector3(6.45, groundHeightAt(6.45, 0.65) - 0.18, 0.65),
        new THREE.Vector3(5.45, 1.45, -0.05),
        new THREE.Vector3(4.55, 3.2, -0.52),
        new THREE.Vector3(3.15, 4.75, -0.78),
        new THREE.Vector3(1.15, 5.18, -0.95)
      ],
      0.34,
      0.11,
      9,
      24
    )
  );
  // Natural forked side twig off the main right branch
  driftwoodGroup.add(
    makeTaperedBranch(
      [
        new THREE.Vector3(4.55, 3.15, -0.52),
        new THREE.Vector3(5.15, 4.05, -1.1),
        new THREE.Vector3(5.65, 4.68, -1.75)
      ],
      0.15,
      0.055,
      7,
      12
    )
  );
  // Grounded mossy driftwood log on the left-rear bank behind the spider shelter
  driftwoodGroup.add(
    makeTaperedBranch(
      [
        new THREE.Vector3(-6.4, groundHeightAt(-6.4, -1.2) - 0.12, -1.2),
        new THREE.Vector3(-4.95, 1.15, -1.85),
        new THREE.Vector3(-3.3, 1.85, -2.55),
        new THREE.Vector3(-2.1, 2.25, -2.95)
      ],
      0.3,
      0.1,
      8,
      16
    )
  );
  group.add(driftwoodGroup);

  // 4. Instanced 3D multi-leaflet botanical fern fronds around the vivarium banks
  const fernGeo = createFernFrondGeometry();
  const fernMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.72,
    metalness: 0.02,
    side: THREE.DoubleSide
  });
  const fernCount = 46;
  const ferns = new THREE.InstancedMesh(fernGeo, fernMat, fernCount);
  const fernData = [];
  const dummy = new THREE.Object3D();
  const cTmp = new THREE.Color();
  for (let i = 0; i < fernCount; i++) {
    let fx, fz;
    if (i < 24) {
      fx = -6.3 + (i / 23) * 12.6 + (rand() - 0.5) * 0.45;
      fz = -2.35 - rand() * 1.45;
    } else if (i < 35) {
      fx = -6.6 + rand() * 1.7;
      fz = -2.0 + rand() * 3.8;
    } else {
      fx = 4.95 + rand() * 1.7;
      fz = -2.1 + rand() * 3.7;
    }
    const fy = groundHeightAt(fx, fz) - 0.06;
    const rotY = Math.atan2(-fx, -fz + 2.5) + (rand() - 0.5) * 1.25;
    const rotX = 0.22 + rand() * 0.46;
    const scale = 0.62 + rand() * 0.72;
    fernData.push({x: fx, y: fy, z: fz, rotY, rotX, scale, phase: rand() * Math.PI * 2});
    dummy.position.set(fx, fy, fz);
    dummy.rotation.set(rotX, rotY, 0);
    dummy.scale.setScalar(scale);
    dummy.updateMatrix();
    ferns.setMatrixAt(i, dummy.matrix);
    cTmp.setHex(0x3f7545).lerp(new THREE.Color(0x88b45e), rand());
    ferns.setColorAt(i, cTmp);
  }
  ferns.instanceMatrix.needsUpdate = true;
  if (ferns.instanceColor) ferns.instanceColor.needsUpdate = true;
  ferns.computeBoundingSphere();
  ferns.castShadow = true;
  ferns.receiveShadow = true;
  group.add(ferns);

  // 5. Plush organic 3D velvet moss cushion pillows (driven by shared TERRAIN_MOSS_CUSHIONS for exact foot IK!)
  const tuftGeo = new THREE.SphereGeometry(0.28, 10, 7, 0, Math.PI * 2, 0, Math.PI * 0.56);
  const tuftMat = new THREE.MeshStandardMaterial({
    map: mossTex.map,
    color: 0xffffff,
    roughness: 0.94,
    metalness: 0.0
  });
  const tufts = new THREE.InstancedMesh(tuftGeo, tuftMat, TERRAIN_MOSS_CUSHIONS.length);
  for (let i = 0; i < TERRAIN_MOSS_CUSHIONS.length; i++) {
    const c = TERRAIN_MOSS_CUSHIONS[i];
    dummy.position.set(c.x, c.baseY, c.z);
    dummy.rotation.set(c.rotX, c.rotY, c.rotZ);
    dummy.scale.set(c.scaleX, c.scaleY, c.scaleZ);
    dummy.updateMatrix();
    tufts.setMatrixAt(i, dummy.matrix);
    cTmp.setHex(0x3a6430).lerp(new THREE.Color(0x7ca648), c.tintMix);
    tufts.setColorAt(i, cTmp);
  }
  tufts.instanceMatrix.needsUpdate = true;
  if (tufts.instanceColor) tufts.instanceColor.needsUpdate = true;
  tufts.computeBoundingSphere();
  tufts.receiveShadow = true;
  group.add(tufts);

  // 6. Instanced smooth river pebbles (driven by shared TERRAIN_PEBBLES for exact foot IK!)
  const pebbleGeo = new THREE.IcosahedronGeometry(0.15, 2);
  const pebbleMat = new THREE.MeshStandardMaterial({color: 0x5c6660, roughness: 0.62, metalness: 0.08});
  const pebbles = new THREE.InstancedMesh(pebbleGeo, pebbleMat, TERRAIN_PEBBLES.length);
  for (let i = 0; i < TERRAIN_PEBBLES.length; i++) {
    const p = TERRAIN_PEBBLES[i];
    dummy.position.set(p.x, p.baseY, p.z);
    dummy.rotation.set(p.rotX, p.rotY, p.rotZ);
    dummy.scale.set(p.scaleX, p.scaleY, p.scaleZ);
    dummy.updateMatrix();
    pebbles.setMatrixAt(i, dummy.matrix);
  }
  pebbles.instanceMatrix.needsUpdate = true;
  pebbles.computeBoundingSphere();
  pebbles.receiveShadow = true;
  group.add(pebbles);

  // 7. Biome-specific 3D props: Amber autumn leaves (InstancedMesh)
  const leafGeo = new THREE.CircleGeometry(0.24, 7);
  leafGeo.scale(1.42, 0.56, 1);
  leafGeo.rotateX(-Math.PI / 2);
  const leafMat = new THREE.MeshStandardMaterial({color: 0xffffff, roughness: 0.78, metalness: 0.02, side: THREE.DoubleSide});
  const leafCount = 60;
  const amberLeaves = new THREE.InstancedMesh(leafGeo, leafMat, leafCount);
  for (let i = 0; i < leafCount; i++) {
    const lx = (rand() - 0.5) * 11.8;
    const lz = -2.0 + rand() * 4.9;
    const ly = groundHeightAt(lx, lz) + 0.035;
    dummy.position.set(lx, ly, lz);
    dummy.rotation.set((rand() - 0.5) * 0.25, rand() * Math.PI * 2, (rand() - 0.5) * 0.22);
    const s = 0.75 + rand() * 0.8;
    dummy.scale.setScalar(s);
    dummy.updateMatrix();
    amberLeaves.setMatrixAt(i, dummy.matrix);
    cTmp.setHex(i % 2 ? 0xd8963e : 0xa15528).lerp(new THREE.Color(0xebc064), rand() * 0.35);
    amberLeaves.setColorAt(i, cTmp);
  }
  amberLeaves.instanceMatrix.needsUpdate = true;
  if (amberLeaves.instanceColor) amberLeaves.instanceColor.needsUpdate = true;
  amberLeaves.computeBoundingSphere();
  amberLeaves.visible = false;
  group.add(amberLeaves);

  // 8. Biome-specific 3D props: Moon bioluminescent mushrooms (bottom-to-top LatheGeometry for solid outward normals!)
  const moonMushrooms = new THREE.Group();
  const stemMat = new THREE.MeshStandardMaterial({color: 0xc2d4f0, emissive: 0x3b63a6, emissiveIntensity: 0.42, roughness: 0.55});
  const capMat = new THREE.MeshStandardMaterial({color: 0x89b4f2, emissive: 0x6ea8ff, emissiveIntensity: 1.05, roughness: 0.28});
  const haloMat = new THREE.MeshBasicMaterial({map: glowTex, color: 0x88c2ff, transparent: true, opacity: 0.45, depthWrite: false, blending: THREE.AdditiveBlending});
  const capLathePts = [
    new THREE.Vector2(0.32, 0.0),
    new THREE.Vector2(0.46, 0.03),
    new THREE.Vector2(0.39, 0.16),
    new THREE.Vector2(0.20, 0.28),
    new THREE.Vector2(0.005, 0.31)
  ];
  const capGeo = new THREE.LatheGeometry(capLathePts, 16);
  const stemGeo = new THREE.CylinderGeometry(0.06, 0.095, 0.58, 8);
  const spotGeo = new THREE.SphereGeometry(0.042, 6, 6);
  const spotMat = new THREE.MeshBasicMaterial({color: 0xeef7ff});
  const haloGeo = new THREE.PlaneGeometry(1.6, 1.6);
  haloGeo.rotateX(-Math.PI / 2);

  for (const [mx, mz, sc] of [
    [-5.2, 0.85, 1.08], [-4.65, 1.25, 0.65], [4.9, 1.15, 1.22],
    [4.15, 0.45, 0.68], [3.55, -2.15, 0.92], [-2.55, -2.35, 0.76]
  ]) {
    const mGroup = new THREE.Group();
    const stem = new THREE.Mesh(stemGeo, stemMat);
    stem.position.y = 0.29;
    const cap = new THREE.Mesh(capGeo, capMat);
    cap.position.y = 0.52;
    const s1 = new THREE.Mesh(spotGeo, spotMat); s1.position.set(-0.14, 0.72, 0.12);
    const s2 = new THREE.Mesh(spotGeo, spotMat); s2.position.set(0.15, 0.68, -0.06);
    const halo = new THREE.Mesh(haloGeo, haloMat); halo.position.y = 0.03;
    mGroup.add(stem, cap, s1, s2, halo);
    mGroup.position.set(mx, groundHeightAt(mx, mz) - 0.02, mz);
    mGroup.scale.setScalar(sc);
    moonMushrooms.add(mGroup);
  }
  moonMushrooms.visible = false;
  group.add(moonMushrooms);

  // 9. Substrate micro-layers: forest bark chips ('bark') and river gravel/pebbles ('pebble')
  const barkChipGeo = new THREE.BoxGeometry(0.32, 0.055, 0.14);
  const barkChipMat = new THREE.MeshStandardMaterial({
    map: barkTex.map,
    color: 0xa47a54,
    roughness: 0.92,
    metalness: 0.02
  });
  const barkChipCount = 72;
  const barkChips = new THREE.InstancedMesh(barkChipGeo, barkChipMat, barkChipCount);
  for (let i = 0; i < barkChipCount; i++) {
    const bx = (rand() - 0.5) * 11.4;
    const bz = -2.2 + rand() * 4.5;
    const by = groundHeightAt(bx, bz) + 0.022;
    dummy.position.set(bx, by, bz);
    dummy.rotation.set((rand() - 0.5) * 0.28, rand() * Math.PI * 2, (rand() - 0.5) * 0.24);
    dummy.scale.set(0.65 + rand() * 0.85, 0.7 + rand() * 0.5, 0.65 + rand() * 0.9);
    dummy.updateMatrix();
    barkChips.setMatrixAt(i, dummy.matrix);
    cTmp.setHex(i % 2 ? 0x8b623f : 0x62442c).lerp(new THREE.Color(0xae8258), rand() * 0.35);
    barkChips.setColorAt(i, cTmp);
  }
  barkChips.instanceMatrix.needsUpdate = true;
  if (barkChips.instanceColor) barkChips.instanceColor.needsUpdate = true;
  barkChips.computeBoundingSphere();
  barkChips.receiveShadow = true;
  barkChips.visible = false;
  group.add(barkChips);

  const extraPebGeo = new THREE.IcosahedronGeometry(0.14, 1);
  const extraPebMat = new THREE.MeshStandardMaterial({color: 0x9aa49e, roughness: 0.56, metalness: 0.08});
  const extraPebCount = 56;
  const extraPebbles = new THREE.InstancedMesh(extraPebGeo, extraPebMat, extraPebCount);
  for (let i = 0; i < extraPebCount; i++) {
    const px = (rand() - 0.5) * 11.2;
    const pz = -2.1 + rand() * 4.4;
    const py = groundHeightAt(px, pz) + 0.02;
    dummy.position.set(px, py, pz);
    dummy.rotation.set((rand() - 0.5) * 0.4, rand() * Math.PI * 2, (rand() - 0.5) * 0.4);
    dummy.scale.set(0.7 + rand() * 0.95, 0.38 + rand() * 0.3, 0.65 + rand() * 0.9);
    dummy.updateMatrix();
    extraPebbles.setMatrixAt(i, dummy.matrix);
    cTmp.setHex(i % 3 === 0 ? 0x86908c : i % 3 === 1 ? 0xa9a192 : 0x67726f);
    extraPebbles.setColorAt(i, cTmp);
  }
  extraPebbles.instanceMatrix.needsUpdate = true;
  if (extraPebbles.instanceColor) extraPebbles.instanceColor.needsUpdate = true;
  extraPebbles.computeBoundingSphere();
  extraPebbles.receiveShadow = true;
  extraPebbles.visible = false;
  group.add(extraPebbles);

  return {
    group,
    terrain,
    terrainMat,
    rockMat,
    ferns,
    fernData,
    tufts,
    tuftMat,
    driftwoodGroup,
    barkChips,
    extraPebbles,
    amberLeaves,
    moonMushrooms
  };
}

function createSculptedRockGeo(radius, seedOffset, flattenY = 0.72) {
  const geo = new THREE.DodecahedronGeometry(radius, 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const n =
      0.86 +
      0.14 * Math.sin(x * 3.1 + seedOffset) * Math.cos(z * 2.7 - seedOffset) +
      0.08 * Math.sin(y * 4.4 + x * 2.3);
    const flatBottom = y < -radius * 0.25 ? 0.62 : 1;
    pos.setXYZ(i, x * n, y * n * flattenY * flatBottom, z * n);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Natural spider shelter (replaces cottage house) supporting 3 customizable woodland styles:
 *  - 'cave': sculpted mossy stone grotto with arched boulder entrance & dark subterranean recess
 *  - 'roots': twisted tree-root den hollow tucked beneath gnarled mossy roots
 *  - 'burrow': sunken moss-rimmed earthen dugout pit in the hillside
 */
export function buildSpiderHouse(barkTex, mossTex, glowTex) {
  const group = new THREE.Group();
  const hx = -4.25, hz = 0.35;
  const hy = groundHeightAt(hx, hz) - 0.1;

  const stoneMat = new THREE.MeshStandardMaterial({
    map: mossTex.map,
    bumpMap: mossTex.bumpMap,
    bumpScale: 0.26,
    color: 0x69766e,
    roughness: 0.9,
    metalness: 0.05
  });
  const darkStoneMat = new THREE.MeshStandardMaterial({
    bumpMap: mossTex.bumpMap,
    bumpScale: 0.2,
    color: 0x434d47,
    roughness: 0.93,
    metalness: 0.04
  });
  const soilMat = new THREE.MeshStandardMaterial({
    bumpMap: barkTex.bumpMap,
    bumpScale: 0.22,
    color: 0x3b2c20,
    roughness: 0.96,
    metalness: 0.0
  });
  const mossCapMat = new THREE.MeshStandardMaterial({
    map: mossTex.map,
    bumpMap: mossTex.bumpMap,
    bumpScale: 0.24,
    color: 0x6f9852,
    roughness: 0.93,
    metalness: 0.0
  });
  const barkMat = new THREE.MeshStandardMaterial({
    map: barkTex.map,
    bumpMap: barkTex.bumpMap,
    bumpScale: 0.18,
    color: 0x8e6b4d,
    roughness: 0.88,
    metalness: 0.02
  });
  const cavernVoidMat = new THREE.MeshBasicMaterial({color: 0x070a08, side: THREE.DoubleSide});
  const cavernInnerMat = new THREE.MeshStandardMaterial({
    color: 0x161a16,
    roughness: 0.98,
    metalness: 0.0,
    side: THREE.BackSide
  });

  // Orient entrance smoothly toward front-right clearing (+x, +z) so the spider enters visibly without clipping
  const entranceRotY = 0.56;

  // === STYLE 1: MOSSY ROCKY CAVE ('cave') ===
  const caveGroup = new THREE.Group();
  caveGroup.rotation.y = entranceRotY;

  // Deep recessed cavern tunnel interior
  const cavernShell = new THREE.Mesh(
    new THREE.CylinderGeometry(0.68, 0.42, 1.48, 16, 1, true),
    cavernInnerMat
  );
  cavernShell.rotation.x = Math.PI / 2;
  cavernShell.position.set(0.0, 0.54, 0.08);
  caveGroup.add(cavernShell);

  const cavernBack = new THREE.Mesh(new THREE.CircleGeometry(0.56, 14), cavernVoidMat);
  cavernBack.position.set(0.0, 0.52, -0.58);
  caveGroup.add(cavernBack);

  const cavernFloor = new THREE.Mesh(new THREE.CircleGeometry(0.84, 14), soilMat);
  cavernFloor.rotation.x = -Math.PI / 2;
  cavernFloor.position.set(0.0, 0.08, 0.34);
  cavernFloor.receiveShadow = true;
  caveGroup.add(cavernFloor);

  // Sculpted overlapping mossy boulders forming a natural rocky cave arch & embankment
  const caveBoulders = [
    // Left pillar stones
    [-0.78, 0.42, 0.42, 0.56, 1.2, 0.95],
    [-0.86, 0.82, 0.16, 0.52, 2.5, 0.82],
    // Right pillar stones
    [0.78, 0.40, 0.44, 0.54, 3.7, 0.92],
    [0.84, 0.80, 0.14, 0.50, 4.9, 0.82],
    // Arched capstone overhang
    [0.0, 1.24, 0.32, 0.72, 6.1, 0.58],
    [-0.46, 1.14, 0.24, 0.54, 7.3, 0.64],
    [0.48, 1.12, 0.26, 0.52, 8.5, 0.62],
    // Solid rear hillside mound boulders
    [0.0, 0.74, -0.68, 0.98, 9.7, 0.88],
    [-0.72, 0.62, -0.45, 0.76, 10.9, 0.85],
    [0.72, 0.60, -0.42, 0.74, 12.1, 0.84],
    // Low entrance threshold stones
    [-0.58, 0.12, 0.86, 0.26, 13.3, 0.55],
    [0.58, 0.12, 0.84, 0.24, 14.5, 0.55]
  ];
  for (let i = 0; i < caveBoulders.length; i++) {
    const [bx, by, bz, rad, seed, flatY] = caveBoulders[i];
    const rock = new THREE.Mesh(
      createSculptedRockGeo(rad, seed, flatY),
      i % 3 === 1 ? darkStoneMat : stoneMat
    );
    rock.position.set(bx, by, bz);
    rock.rotation.set((seed % 0.4) - 0.2, seed, ((seed * 1.7) % 0.3) - 0.15);
    rock.castShadow = true;
    rock.receiveShadow = true;
    caveGroup.add(rock);
  }

  // Lush moss cushions growing atop the cave arch
  for (const [mx, my, mz, sx, sy, sz] of [
    [0.0, 1.54, 0.18, 0.85, 0.28, 0.68],
    [-0.55, 1.28, -0.15, 0.64, 0.24, 0.58],
    [0.54, 1.22, -0.12, 0.58, 0.22, 0.52],
    [0.0, 1.38, -0.52, 0.92, 0.32, 0.65]
  ]) {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.62, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), mossCapMat);
    cap.position.set(mx, my, mz);
    cap.scale.set(sx, sy, sz);
    cap.receiveShadow = true;
    caveGroup.add(cap);
  }

  // Trailing exposed woodland roots draping naturally over the cave mouth
  for (const pts of [
    [new THREE.Vector3(-0.35, 1.52, 0.05), new THREE.Vector3(-0.62, 1.08, 0.62), new THREE.Vector3(-0.78, 0.26, 0.85)],
    [new THREE.Vector3(0.28, 1.48, 0.08), new THREE.Vector3(0.58, 1.02, 0.64), new THREE.Vector3(0.76, 0.22, 0.82)]
  ]) {
    const rootCurve = new THREE.CatmullRomCurve3(pts);
    const rootMesh = new THREE.Mesh(new THREE.TubeGeometry(rootCurve, 12, 0.055, 6, false), barkMat);
    rootMesh.castShadow = true;
    caveGroup.add(rootMesh);
  }
  group.add(caveGroup);

  // === STYLE 2: GNARLED TREE-ROOT HOLLOW ('roots') ===
  const rootsGroup = new THREE.Group();
  rootsGroup.rotation.y = entranceRotY;

  const rootBank = new THREE.Mesh(createSculptedRockGeo(1.02, 21.4, 0.78), soilMat);
  rootBank.position.set(0.0, 0.58, -0.45);
  rootBank.castShadow = true;
  rootBank.receiveShadow = true;
  rootsGroup.add(rootBank);

  const rootHollow = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.38, 1.28, 14, 1, true), cavernInnerMat);
  rootHollow.rotation.x = Math.PI / 2;
  rootHollow.position.set(0.0, 0.48, 0.1);
  rootsGroup.add(rootHollow);

  const rootVoid = new THREE.Mesh(new THREE.CircleGeometry(0.52, 14), cavernVoidMat);
  rootVoid.position.set(0.0, 0.48, -0.48);
  rootsGroup.add(rootVoid);

  const rootCrown = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.84, 0.72, 12), barkMat);
  rootCrown.position.set(0.0, 1.24, -0.18);
  rootCrown.castShadow = true;
  rootsGroup.add(rootCrown);

  const rootMossTop = new THREE.Mesh(new THREE.SphereGeometry(0.74, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), mossCapMat);
  rootMossTop.position.set(0.0, 1.50, -0.18);
  rootMossTop.scale.set(1.05, 0.36, 0.96);
  rootsGroup.add(rootMossTop);

  // 5 dramatic gnarled roots arching around the hollow entrance into the soil
  const rootCurves = [
    [new THREE.Vector3(-0.35, 1.38, 0.12), new THREE.Vector3(-0.82, 0.95, 0.52), new THREE.Vector3(-1.02, 0.08, 0.95)],
    [new THREE.Vector3(0.35, 1.38, 0.12), new THREE.Vector3(0.84, 0.92, 0.50), new THREE.Vector3(1.02, 0.06, 0.92)],
    [new THREE.Vector3(0.0, 1.44, 0.16), new THREE.Vector3(0.14, 1.12, 0.68), new THREE.Vector3(0.62, 0.52, 0.82)],
    [new THREE.Vector3(-0.48, 1.26, -0.18), new THREE.Vector3(-1.05, 0.76, -0.12), new THREE.Vector3(-1.18, 0.04, 0.16)],
    [new THREE.Vector3(0.48, 1.26, -0.18), new THREE.Vector3(1.02, 0.74, -0.14), new THREE.Vector3(1.16, 0.04, 0.18)]
  ];
  for (let i = 0; i < rootCurves.length; i++) {
    const curve = new THREE.CatmullRomCurve3(rootCurves[i]);
    const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 14, i < 2 ? 0.15 : 0.11, 7, false), barkMat);
    tube.castShadow = true;
    tube.receiveShadow = true;
    rootsGroup.add(tube);
  }
  rootsGroup.visible = false;
  group.add(rootsGroup);

  // === STYLE 3: SUNKEN EARTHEN BURROW PIT ('burrow') ===
  const burrowGroup = new THREE.Group();
  burrowGroup.rotation.y = entranceRotY;

  // Natural sculpted earthen berm built from irregular displaced soil mounds around the dugout pit
  const burrowSoilNodes = [
    [-0.78, 0.24, 0.26, 0.44, 0.56, 34.1],
    [-0.92, 0.34, -0.18, 0.50, 0.62, 35.3],
    [-0.64, 0.44, -0.62, 0.56, 0.68, 36.5],
    [-0.12, 0.50, -0.82, 0.62, 0.66, 37.7],
    [0.44, 0.46, -0.68, 0.58, 0.64, 38.9],
    [0.84, 0.36, -0.24, 0.52, 0.60, 39.2],
    [0.74, 0.24, 0.28, 0.42, 0.54, 40.4],
    [-0.42, 0.14, 0.64, 0.30, 0.42, 41.6],
    [0.44, 0.14, 0.62, 0.28, 0.42, 42.8]
  ];
  for (const [bx, by, bz, brad, bflat, bseed] of burrowSoilNodes) {
    const mound = new THREE.Mesh(createSculptedRockGeo(brad, bseed, bflat), soilMat);
    mound.position.set(bx, by, bz);
    mound.castShadow = true;
    mound.receiveShadow = true;
    burrowGroup.add(mound);
  }

  // Overhanging turf & moss roof lip sloping smoothly into the back hill
  const turfHood = new THREE.Mesh(createSculptedRockGeo(0.92, 33.2, 0.48), mossCapMat);
  turfHood.position.set(0.0, 0.68, -0.26);
  turfHood.scale.set(1.18, 0.88, 1.04);
  turfHood.castShadow = true;
  turfHood.receiveShadow = true;
  burrowGroup.add(turfHood);

  // Deep angled earthen pit opening receding downward into the bank
  const pitTube = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.32, 1.24, 14, 1, true), cavernInnerMat);
  pitTube.rotation.x = Math.PI / 2 + 0.24;
  pitTube.position.set(0.0, 0.30, 0.06);
  burrowGroup.add(pitTube);

  const pitDark = new THREE.Mesh(new THREE.CircleGeometry(0.46, 14), cavernVoidMat);
  pitDark.rotation.x = 0.24;
  pitDark.position.set(0.0, 0.22, -0.42);
  burrowGroup.add(pitDark);

  // Small stabilizing river stones wedged into the earthen burrow lip
  for (const [rx, ry, rz, rad, sd] of [
    [-0.66, 0.24, 0.52, 0.24, 41.1],
    [0.64, 0.22, 0.54, 0.22, 42.3],
    [-0.84, 0.36, 0.06, 0.28, 43.5],
    [0.82, 0.34, 0.08, 0.26, 44.7]
  ]) {
    const st = new THREE.Mesh(createSculptedRockGeo(rad, sd, 0.62), stoneMat);
    st.position.set(rx, ry, rz);
    st.castShadow = true;
    st.receiveShadow = true;
    burrowGroup.add(st);
  }
  burrowGroup.visible = false;
  group.add(burrowGroup);

  // Subtle organic warm depth shimmer at the cave threshold (soft spore/amber ambiance)
  const doorSpill = new THREE.Mesh(
    new THREE.PlaneGeometry(2.2, 1.8),
    new THREE.MeshBasicMaterial({
      map: glowTex,
      color: 0xdca85c,
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    })
  );
  doorSpill.rotation.x = -Math.PI / 2;
  doorSpill.position.set(0.56, 0.1, 0.92);
  group.add(doorSpill);

  const lanternLight = new THREE.PointLight(0xdca85a, 0.85, 5.2, 1.9);
  lanternLight.position.set(0.42, 0.66, 0.72);
  group.add(lanternLight);

  // Invisible raycast proxy sphere keeping sleep/wake clicks working seamlessly
  const hitProxy = new THREE.Mesh(
    new THREE.SphereGeometry(1.42, 8, 8),
    new THREE.MeshBasicMaterial({visible: false})
  );
  hitProxy.position.set(0, 0.78, 0.08);
  hitProxy.userData.kind = 'house';
  group.add(hitProxy);

  function setStyle(style) {
    caveGroup.visible = style !== 'roots' && style !== 'burrow';
    rootsGroup.visible = style === 'roots';
    burrowGroup.visible = style === 'burrow';
  }

  group.position.set(hx, hy, hz);
  return {group, lanternLight, doorSpill, hitProxy, setStyle};
}

export function buildSpiderModel(species, shadowTex) {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const abdTex = createAbdomenTexture(species);
  const abdMat = new THREE.MeshStandardMaterial({
    map: abdTex,
    color: 0xffffff,
    roughness: species === 'funnel' ? 0.8 : 0.72,
    metalness: 0.04
  });
  const cephColor = species === 'jumper' ? 0x3f2d26 : species === 'weaver' ? 0x7a421e : 0x3b343e;
  const cephMat = new THREE.MeshStandardMaterial({color: cephColor, roughness: 0.68, metalness: 0.06});
  const legColor = species === 'jumper' ? 0x70513f : species === 'weaver' ? 0xb56b34 : 0x574c5a;
  const legMat = new THREE.MeshStandardMaterial({color: legColor, roughness: 0.6, metalness: 0.06});
  const tarsusMat = new THREE.MeshStandardMaterial({color: 0x261d1a, roughness: 0.55, metalness: 0.08});
  const eyeMat = new THREE.MeshPhysicalMaterial({color: 0x050608, roughness: 0.04, metalness: 0.12, clearcoat: 1.0, clearcoatRoughness: 0.03});
  const glintMat = new THREE.MeshBasicMaterial({color: 0xffffff});

  // 1. Cephalothorax (head/chest)
  const ceph = new THREE.Mesh(new THREE.SphereGeometry(0.32, 16, 12), cephMat);
  ceph.scale.set(1.1, 0.86, 1.04);
  ceph.position.set(0.24, 0.39, 0);
  ceph.castShadow = true;
  bodyGroup.add(ceph);

  // 2. Sculpted species-distinct abdomen
  const abd = new THREE.Mesh(new THREE.SphereGeometry(0.42, 18, 14), abdMat);
  if (species === 'weaver') {
    abd.scale.set(1.22, 1.08, 1.15);
    abd.position.set(-0.42, 0.49, 0);
  } else if (species === 'funnel') {
    abd.scale.set(1.42, 0.82, 0.92);
    abd.position.set(-0.48, 0.39, 0);
  } else {
    abd.scale.set(1.15, 0.92, 0.98);
    abd.position.set(-0.36, 0.43, 0);
  }
  abd.castShadow = true;
  bodyGroup.add(abd);

  // 3. Expressive glossy frontal eyes with crisp white catchlights
  const mainEyeR = species === 'jumper' ? 0.115 : 0.068;
  const sideEyeR = species === 'jumper' ? 0.065 : 0.044;
  const mainEyeGeo = new THREE.SphereGeometry(mainEyeR, 10, 8);
  const sideEyeGeo = new THREE.SphereGeometry(sideEyeR, 8, 6);
  const glintGeo = new THREE.SphereGeometry(mainEyeR * 0.28, 6, 6);
  for (const side of [-1, 1]) {
    const e1 = new THREE.Mesh(mainEyeGeo, eyeMat);
    e1.position.set(0.52, 0.45, side * 0.115);
    bodyGroup.add(e1);

    const glint = new THREE.Mesh(glintGeo, glintMat);
    glint.position.set(0.52 + mainEyeR * 0.84, 0.45 + mainEyeR * 0.34, side * 0.115 + side * mainEyeR * 0.22);
    bodyGroup.add(glint);

    const e2 = new THREE.Mesh(sideEyeGeo, eyeMat);
    e2.position.set(0.44, 0.48, side * 0.25);
    bodyGroup.add(e2);
  }

  // 4. Fuzzy pedipalps at the front
  const palpGeo = new THREE.CapsuleGeometry(0.056, 0.15, 4, 6);
  const palps = [];
  for (const side of [-1, 1]) {
    const p = new THREE.Mesh(palpGeo, legMat);
    p.position.set(0.56, 0.27, side * 0.13);
    p.rotation.z = -0.45;
    bodyGroup.add(p);
    palps.push(p);
  }

  // 5. Eight articulated 2-segment legs arching OUTWARD & UP at the femur, then DOWN to plant on moss (y = 0)!
  // In hip local space, +X ALWAYS points outward away from spider centerline and +Y is up.
  const femurLen = species === 'weaver' ? 0.64 : species === 'funnel' ? 0.56 : 0.46;
  const tibiaLen = species === 'weaver' ? 0.82 : species === 'funnel' ? 0.72 : 0.66;
  const femurAngle = 0.94; // angle from +Y toward +X: sin(0.94)=0.81 outward, cos(0.94)=0.59 up
  const femurGeo = new THREE.CapsuleGeometry(0.048, femurLen, 4, 6);
  femurGeo.translate(0, femurLen * 0.5, 0);
  const tibiaGeo = new THREE.CapsuleGeometry(0.036, tibiaLen, 4, 6);
  tibiaGeo.translate(0, -tibiaLen * 0.5, 0);
  const footGeo = new THREE.SphereGeometry(0.042, 6, 6);

  const legs = [];
  const legAngles = [0.68, 0.22, -0.24, -0.72]; // forward to rear fan
  for (const side of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const hip = new THREE.Group();
      hip.position.set(0.28 - i * 0.13, 0.34, side * 0.22);
      // Correct Three.js R_y sign so local +X points cleanly OUTWARD on BOTH +Z (side=+1) and -Z (side=-1)!
      const baseYaw = side > 0 ? -Math.PI / 2 + legAngles[i] : Math.PI / 2 - legAngles[i];
      hip.rotation.y = baseYaw;

      const femur = new THREE.Mesh(femurGeo, legMat);
      femur.rotation.z = -femurAngle;
      femur.castShadow = true;
      hip.add(femur);

      const knee = new THREE.Group();
      knee.position.set(Math.sin(femurAngle) * femurLen, Math.cos(femurAngle) * femurLen, 0);
      const tibia = new THREE.Mesh(tibiaGeo, tarsusMat);
      tibia.rotation.z = 0.34; // leans outward & downward so tip plants neatly on y = 0!
      tibia.castShadow = true;
      knee.add(tibia);

      const foot = new THREE.Mesh(footGeo, tarsusMat);
      foot.position.set(Math.sin(0.34) * tibiaLen, -Math.cos(0.34) * tibiaLen, 0);
      knee.add(foot);

      hip.add(knee);
      bodyGroup.add(hip);
      legs.push({hip, knee, side, idx: i, baseYaw});
    }
  }

  // Ground contact shadow disc
  const shadowDisc = new THREE.Mesh(
    new THREE.PlaneGeometry(1.95, 1.55),
    new THREE.MeshBasicMaterial({map: shadowTex, transparent: true, opacity: 0.54, depthWrite: false})
  );
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.03;
  root.add(shadowDisc);

  // Invisible raycast proxy sphere for easy petting clicks
  const hitProxy = new THREE.Mesh(
    new THREE.SphereGeometry(1.0, 8, 8),
    new THREE.MeshBasicMaterial({visible: false})
  );
  hitProxy.position.set(0, 0.45, 0);
  hitProxy.userData.kind = 'spider';
  bodyGroup.add(hitProxy);

  return {root, bodyGroup, legs, palps, shadowDisc, hitProxy};
}

export function buildWebs3D() {
  const group = new THREE.Group();

  // 1. 3D Silk Orb Web (Weaver) built from real slender 3D silk cylinders so it gleams clearly at every angle!
  const orbGroup = new THREE.Group();
  const webCx = ((760 - 576) / 576) * WORLD.stageHalfW; // ~1.98
  const webCy = 2.92;
  const webRx = 2.38, webRy = 2.15;

  const orbSegments = [];
  const spokes = 18;
  // Radial spokes + outer anchor guy-lines
  for (let i = 0; i < spokes; i++) {
    const a = (i * Math.PI * 2) / spokes;
    const reach = i % 3 === 0 ? 1.24 : 1.06;
    orbSegments.push([
      0, 0, 0,
      Math.cos(a) * webRx * reach,
      Math.sin(a) * webRy * reach,
      Math.sin(a * 2) * 0.08
    ]);
  }
  // Concentric capture spiral rings
  for (let ring = 1; ring <= 8; ring++) {
    const r = ring / 8;
    for (let i = 0; i < spokes; i++) {
      const a0 = (i * Math.PI * 2) / spokes;
      const a1 = ((i + 1) * Math.PI * 2) / spokes;
      orbSegments.push([
        Math.cos(a0) * webRx * r, Math.sin(a0) * webRy * r, Math.sin(a0 * 2) * 0.06 * r,
        Math.cos(a1) * webRx * r, Math.sin(a1) * webRy * r, Math.sin(a1 * 2) * 0.06 * r
      ]);
    }
  }
  const orbMat = new THREE.MeshStandardMaterial({
    color: 0xf4fcfb,
    emissive: 0xcbf2ea,
    emissiveIntensity: 0.72,
    roughness: 0.22,
    metalness: 0.08,
    transparent: true,
    opacity: 0.86
  });
  const orbSilkMesh = createSilkStrandsMesh(orbSegments, 0.016, orbMat);
  orbGroup.add(orbSilkMesh);

  // Glistening 3D dew droplets clinging to the orb web
  const dewGeo = new THREE.SphereGeometry(0.052, 8, 6);
  const dewMat = new THREE.MeshPhysicalMaterial({
    color: 0xf0fcf9,
    emissive: 0xa4dce0,
    emissiveIntensity: 0.35,
    roughness: 0.04,
    metalness: 0.0,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.92
  });
  const dewCount = 24;
  const dewInst = new THREE.InstancedMesh(dewGeo, dewMat, dewCount);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < dewCount; i++) {
    const a = i * 2.399, r = 0.22 + (i % 5) * 0.18;
    dummy.position.set(Math.cos(a) * webRx * r, Math.sin(a) * webRy * r, Math.sin(a * 2) * 0.06 * r);
    dummy.scale.setScalar(0.75 + (i % 3) * 0.35);
    dummy.updateMatrix();
    dewInst.setMatrixAt(i, dummy.matrix);
  }
  dewInst.instanceMatrix.needsUpdate = true;
  dewInst.computeBoundingSphere();
  orbGroup.add(dewInst);

  // Invisible raycast plane for placing prey directly on the 3D orb web
  const webHitPlane = new THREE.Mesh(
    new THREE.CircleGeometry(webRx * 1.15, 16),
    new THREE.MeshBasicMaterial({visible: false, side: THREE.DoubleSide})
  );
  webHitPlane.userData.kind = 'web';
  orbGroup.add(webHitPlane);

  orbGroup.position.set(webCx, webCy, WORLD.webZ);
  orbGroup.visible = false;
  group.add(orbGroup);

  // 2. Real 3D Excavated Earthen Funnel Burrow Pit (Funnel Spider digs directly into the soil!)
  const funnelGroup = new THREE.Group();
  const fx = ((355 - 576) / 576) * WORLD.stageHalfW; // ~-2.38
  const fz = 1.05;
  const fy = groundHeightAt(fx, fz);

  const burrowSoilMat = new THREE.MeshStandardMaterial({
    color: 0x453122,
    roughness: 0.96,
    metalness: 0.0
  });
  const darkEarthMat = new THREE.MeshStandardMaterial({
    color: 0x22170f,
    roughness: 0.98,
    metalness: 0.0,
    side: THREE.DoubleSide
  });
  const pitVoidMat = new THREE.MeshBasicMaterial({color: 0x060403});

  // Raised excavated soil berm/mound around the dug burrow pit (displaced torus + organic earth clods)
  const bermRingGeo = new THREE.TorusGeometry(0.68, 0.24, 10, 22);
  bermRingGeo.rotateX(Math.PI / 2);
  const bPos = bermRingGeo.attributes.position;
  for (let i = 0; i < bPos.count; i++) {
    const vx = bPos.getX(i);
    const vy = bPos.getY(i);
    const vz = bPos.getZ(i);
    // Higher mound on the back-left side where soil is pushed out, lower entry lip toward +x
    const angle = Math.atan2(vz, vx);
    const lipMul = 0.65 + 0.55 * (1 - Math.cos(angle));
    const lump = 0.88 + 0.22 * Math.sin(vx * 7.2 + vz * 5.4);
    bPos.setXYZ(i, vx * lump, Math.max(-0.08, vy * lipMul * lump), vz * lump);
  }
  bermRingGeo.computeVertexNormals();
  const soilBerm = new THREE.Mesh(bermRingGeo, burrowSoilMat);
  soilBerm.position.set(fx - 0.16, fy + 0.05, fz - 0.04);
  soilBerm.castShadow = true;
  soilBerm.receiveShadow = true;
  funnelGroup.add(soilBerm);

  // Recessed sloping subterranean earthen burrow shaft descending INTO the soil!
  const shaftGeo = new THREE.CylinderGeometry(0.56, 0.22, 0.72, 18, 1, true);
  const shaftMesh = new THREE.Mesh(shaftGeo, darkEarthMat);
  shaftMesh.position.set(fx - 0.22, fy - 0.16, fz - 0.06);
  shaftMesh.rotation.z = 0.34;
  funnelGroup.add(shaftMesh);

  // Deep dark subterranean pit mouth flush inside the berm
  const pitHole = new THREE.Mesh(new THREE.CircleGeometry(0.54, 18), pitVoidMat);
  pitHole.rotation.x = -Math.PI / 2;
  pitHole.position.set(fx - 0.18, fy + 0.045, fz - 0.05);
  funnelGroup.add(pitHole);

  // Freshly dug soil crumbs & small earth clods scattered around the burrow rim
  const clodGeo = new THREE.DodecahedronGeometry(0.09, 0);
  const clodMesh = new THREE.InstancedMesh(clodGeo, burrowSoilMat, 18);
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2 + 0.2;
    const dist = 0.66 + (i % 4) * 0.14;
    const cx = fx - 0.16 + Math.cos(a) * dist;
    const cz = fz - 0.04 + Math.sin(a) * dist * 0.88;
    const cy = groundHeightAt(cx, cz) + 0.03;
    dummy.position.set(cx, cy, cz);
    dummy.rotation.set(i * 0.7, i * 1.1, i * 0.5);
    dummy.scale.set(0.75 + (i % 3) * 0.42, 0.48 + (i % 2) * 0.28, 0.72 + ((i + 1) % 3) * 0.35);
    dummy.updateMatrix();
    clodMesh.setMatrixAt(i, dummy.matrix);
  }
  clodMesh.instanceMatrix.needsUpdate = true;
  clodMesh.computeBoundingSphere();
  clodMesh.castShadow = true;
  clodMesh.receiveShadow = true;
  funnelGroup.add(clodMesh);

  // Delicate silk collar hugging the earthen pit lip + ground-hugging radial signal tripwires
  const funnelShellMat = new THREE.MeshStandardMaterial({
    color: 0xe6e0d4,
    emissive: 0x8e867a,
    emissiveIntensity: 0.14,
    roughness: 0.68,
    metalness: 0.0,
    transparent: true,
    opacity: 0.58,
    side: THREE.DoubleSide
  });
  const collarGeo = new THREE.RingGeometry(0.46, 0.64, 20);
  collarGeo.rotateX(-Math.PI / 2);
  const silkCollar = new THREE.Mesh(collarGeo, funnelShellMat);
  silkCollar.position.set(fx - 0.18, fy + 0.065, fz - 0.05);
  funnelGroup.add(silkCollar);

  const carpetSegs = [];
  for (let i = 0; i < 10; i++) {
    const spread = (i / 9 - 0.5) * 1.75;
    const startX = fx + 0.24;
    const startZ = fz - 0.04 + spread * 0.24;
    const endX = fx + 2.85;
    const endZ = fz + spread;
    const midX = (startX + endX) * 0.5;
    const midZ = (startZ + endZ) * 0.5;
    carpetSegs.push(
      [startX, groundHeightAt(startX, startZ) + 0.05, startZ, midX, groundHeightAt(midX, midZ) + 0.032, midZ],
      [midX, groundHeightAt(midX, midZ) + 0.032, midZ, endX, groundHeightAt(endX, endZ) + 0.025, endZ]
    );
  }
  const carpetMat = new THREE.MeshStandardMaterial({
    color: 0xebe6dc,
    emissive: 0xa69f90,
    emissiveIntensity: 0.2,
    roughness: 0.42,
    transparent: true,
    opacity: 0.48
  });
  funnelGroup.add(createSilkStrandsMesh(carpetSegs, 0.0075, carpetMat));

  funnelGroup.visible = false;
  group.add(funnelGroup);

  return {group, orbGroup, orbMat, webHitPlane, funnelGroup, funnelShellMat, carpetMat, soilBerm};
}

/**
 * Customizable 3D terrarium decor props (all grounded flush on groundHeightAt and matched to
 * exact collision radii in terrarium-custom.mjs so spiders never clip through them):
 *  - crystalsGroup: mineral quartz crystal cluster at (3.95, -1.68)
 *  - mushroomsGroup: woodland mushroom clusters at (-0.95, -1.88) and (4.55, 1.25)
 *  - cairnGroup: stacked river-stone cairn at (1.55, -1.52)
 */
export function buildCustomDecor3D(mossTex, glowTex) {
  const group = new THREE.Group();

  // 1. Mineral Quartz Crystal Cluster at (3.28, -2.02)
  const crystalsGroup = new THREE.Group();
  const cx = 3.28, cz = -2.02;
  const cy = groundHeightAt(cx, cz) - 0.05;

  const slateBase = new THREE.Mesh(
    createSculptedRockGeo(0.58, 51.3, 0.48),
    new THREE.MeshStandardMaterial({color: 0x3b4448, roughness: 0.86, metalness: 0.12})
  );
  slateBase.position.y = 0.14;
  slateBase.castShadow = true;
  slateBase.receiveShadow = true;
  crystalsGroup.add(slateBase);

  const crystalMat = new THREE.MeshPhysicalMaterial({
    color: 0x9de8dc,
    emissive: 0x38968a,
    emissiveIntensity: 0.48,
    roughness: 0.14,
    metalness: 0.08,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
    transparent: true,
    opacity: 0.86
  });
  const crystalDefs = [
    [0.0, 0.0, 0.17, 1.18, 0.08, 0.12, 0.0],
    [-0.24, 0.14, 0.13, 0.84, 0.24, -0.26, 0.6],
    [0.26, 0.12, 0.14, 0.92, -0.22, 0.28, 1.2],
    [0.10, -0.22, 0.12, 0.78, -0.28, -0.14, 1.9],
    [-0.18, -0.20, 0.11, 0.66, 0.26, 0.22, 2.5],
    [0.34, -0.10, 0.09, 0.56, -0.36, 0.18, 3.1],
    [-0.32, -0.02, 0.09, 0.52, 0.34, -0.12, 3.8]
  ];
  for (const [dx, dz, rad, h, rx, rz, ry] of crystalDefs) {
    const spire = new THREE.Group();
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(rad * 0.74, rad, h * 0.72, 6), crystalMat);
    shaft.position.y = h * 0.36;
    const tip = new THREE.Mesh(new THREE.ConeGeometry(rad * 0.74, h * 0.28, 6), crystalMat);
    tip.position.y = h * 0.72 + h * 0.14;
    shaft.castShadow = true;
    spire.add(shaft, tip);
    spire.position.set(dx, 0.08, dz);
    spire.rotation.set(rx, ry, rz);
    crystalsGroup.add(spire);
  }
  const crystalGlow = new THREE.Mesh(
    new THREE.PlaneGeometry(2.1, 2.1),
    new THREE.MeshBasicMaterial({
      map: glowTex,
      color: 0x7ef0dd,
      transparent: true,
      opacity: 0.28,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    })
  );
  crystalGlow.rotation.x = -Math.PI / 2;
  crystalGlow.position.y = 0.09;
  crystalsGroup.add(crystalGlow);

  crystalsGroup.position.set(cx, cy, cz);
  crystalsGroup.visible = false;
  group.add(crystalsGroup);

  // 2. Woodland Mushroom Grove at (-0.95, -1.88) and (4.55, 1.25)
  const mushroomsGroup = new THREE.Group();
  const mStemMat = new THREE.MeshStandardMaterial({color: 0xe6dbc4, roughness: 0.72, metalness: 0.0});
  const mCapMatA = new THREE.MeshStandardMaterial({color: 0xc26e3c, roughness: 0.54, metalness: 0.02});
  const mCapMatB = new THREE.MeshStandardMaterial({color: 0xdca052, roughness: 0.56, metalness: 0.02});
  const mSpotMat = new THREE.MeshStandardMaterial({color: 0xf6edd6, roughness: 0.8});
  const mCapGeo = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.24, 0.0),
      new THREE.Vector2(0.32, 0.03),
      new THREE.Vector2(0.26, 0.14),
      new THREE.Vector2(0.12, 0.22),
      new THREE.Vector2(0.005, 0.24)
    ],
    14
  );
  const mStemGeo = new THREE.CylinderGeometry(0.048, 0.075, 0.42, 8);
  const mSpotGeo = new THREE.SphereGeometry(0.026, 6, 6);

  const mushroomSpecs = [
    [-0.95, -1.88, 1.05, 0.12, 0.05, 0],
    [-1.22, -1.72, 0.74, -0.15, 0.14, 1],
    [-0.72, -1.74, 0.62, 0.18, -0.12, 1],
    [4.55, 1.25, 1.08, -0.1, -0.08, 0],
    [4.28, 1.38, 0.72, 0.14, 0.12, 1],
    [4.74, 1.06, 0.58, -0.16, 0.08, 0]
  ];
  for (const [mx, mz, sc, tiltX, tiltZ, variant] of mushroomSpecs) {
    const m = new THREE.Group();
    const st = new THREE.Mesh(mStemGeo, mStemMat);
    st.position.y = 0.21;
    st.castShadow = true;
    const cap = new THREE.Mesh(mCapGeo, variant ? mCapMatB : mCapMatA);
    cap.position.y = 0.38;
    cap.castShadow = true;
    const sp1 = new THREE.Mesh(mSpotGeo, mSpotMat);
    sp1.position.set(-0.1, 0.52, 0.09);
    const sp2 = new THREE.Mesh(mSpotGeo, mSpotMat);
    sp2.position.set(0.11, 0.50, -0.06);
    m.add(st, cap, sp1, sp2);
    m.position.set(mx, groundHeightAt(mx, mz) - 0.03, mz);
    m.rotation.set(tiltX, mx * 2.1, tiltZ);
    m.scale.setScalar(sc);
    mushroomsGroup.add(m);
  }
  group.add(mushroomsGroup);

  // 3. Stacked Smooth River-Stone Cairn at (1.55, -1.52)
  const cairnGroup = new THREE.Group();
  const rx = 1.55, rz = -1.52;
  const ry = groundHeightAt(rx, rz) - 0.04;
  const cairnMatA = new THREE.MeshStandardMaterial({
    map: mossTex.map,
    color: 0x7c8782,
    roughness: 0.66,
    metalness: 0.08
  });
  const cairnMatB = new THREE.MeshStandardMaterial({
    color: 0x999588,
    roughness: 0.58,
    metalness: 0.06
  });
  const stackDefs = [
    [0.0, 0.14, 0.0, 0.46, 0.34, 0.42, 0.04, 0.2, 0],
    [0.04, 0.39, -0.02, 0.36, 0.28, 0.33, -0.05, 1.1, 1],
    [-0.03, 0.60, 0.03, 0.28, 0.24, 0.25, 0.06, 2.3, 0],
    [0.02, 0.78, -0.01, 0.20, 0.19, 0.19, -0.04, 0.8, 1],
    [0.0, 0.92, 0.0, 0.12, 0.14, 0.12, 0.02, 1.9, 0]
  ];
  for (const [sx, sy, sz, rxS, ryS, rzS, tilt, yaw, matIdx] of stackDefs) {
    const stone = new THREE.Mesh(
      createSculptedRockGeo(1, 61 + sy * 10, 0.55),
      matIdx ? cairnMatB : cairnMatA
    );
    stone.position.set(sx, sy, sz);
    stone.scale.set(rxS, ryS, rzS);
    stone.rotation.set(tilt, yaw, -tilt * 0.5);
    stone.castShadow = true;
    stone.receiveShadow = true;
    cairnGroup.add(stone);
  }
  cairnGroup.position.set(rx, ry, rz);
  cairnGroup.visible = false;
  group.add(cairnGroup);

  // 4. Carved Stone Water Dish ('waterdish') at (2.38, 1.48)
  const waterdishGroup = new THREE.Group();
  const wx = 2.38, wz = 1.48;
  const wy = groundHeightAt(wx, wz) - 0.03;
  const basinStoneMat = new THREE.MeshStandardMaterial({
    map: mossTex.map,
    color: 0x67726c,
    roughness: 0.78,
    metalness: 0.06
  });
  const waterMat = new THREE.MeshPhysicalMaterial({
    color: 0x4ca8b6,
    emissive: 0x164a56,
    emissiveIntensity: 0.25,
    roughness: 0.04,
    metalness: 0.08,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    transparent: true,
    opacity: 0.88
  });
  const dishRim = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.13, 9, 20), basinStoneMat);
  dishRim.rotation.x = Math.PI / 2;
  dishRim.position.y = 0.12;
  dishRim.scale.set(1.08, 0.94, 0.82);
  dishRim.castShadow = true;
  dishRim.receiveShadow = true;
  waterdishGroup.add(dishRim);

  const dishFloor = new THREE.Mesh(new THREE.CylinderGeometry(0.40, 0.48, 0.14, 16), basinStoneMat);
  dishFloor.position.y = 0.06;
  dishFloor.receiveShadow = true;
  waterdishGroup.add(dishFloor);

  const waterSurface = new THREE.Mesh(new THREE.CircleGeometry(0.38, 18), waterMat);
  waterSurface.rotation.x = -Math.PI / 2;
  waterSurface.position.y = 0.16;
  waterdishGroup.add(waterSurface);

  const waterRippleMat = new THREE.MeshBasicMaterial({
    color: 0xdcf8ff,
    transparent: true,
    opacity: 0.35,
    depthWrite: false
  });
  const waterRipple = new THREE.Mesh(new THREE.RingGeometry(0.11, 0.15, 20), waterRippleMat);
  waterRipple.rotation.x = -Math.PI / 2;
  waterRipple.position.y = 0.168;
  waterdishGroup.add(waterRipple);

  waterdishGroup.position.set(wx, wy, wz);
  group.add(waterdishGroup);

  // 5. Botanical Echeveria Succulents ('succulents') at (-2.08, -1.96)
  const succulentsGroup = new THREE.Group();
  const sx = -2.08, sz = -1.96;
  const sy = groundHeightAt(sx, sz) - 0.02;
  const succMatA = new THREE.MeshStandardMaterial({color: 0x5c9472, roughness: 0.56, metalness: 0.02});
  const succMatB = new THREE.MeshStandardMaterial({color: 0x7cb088, roughness: 0.52, metalness: 0.02});
  const petalGeo = new THREE.SphereGeometry(0.14, 8, 6);
  petalGeo.scale(1.45, 0.36, 0.85);
  const rosetteDefs = [
    [0.0, 0.0, 1.05],
    [-0.36, 0.24, 0.72],
    [0.34, 0.18, 0.66]
  ];
  for (const [ox, oz, sc] of rosetteDefs) {
    const ros = new THREE.Group();
    for (let ring = 0; ring < 3; ring++) {
      const count = ring === 0 ? 5 : ring === 1 ? 7 : 9;
      const rad = 0.09 + ring * 0.105;
      const tilt = 0.95 - ring * 0.32;
      for (let k = 0; k < count; k++) {
        const a = (k / count) * Math.PI * 2 + ring * 0.45;
        const p = new THREE.Mesh(petalGeo, ring === 0 ? succMatB : succMatA);
        p.position.set(Math.cos(a) * rad, 0.06 + (2 - ring) * 0.055, Math.sin(a) * rad);
        p.rotation.set(0, -a, tilt);
        p.scale.setScalar(0.62 + ring * 0.22);
        p.castShadow = true;
        ros.add(p);
      }
    }
    ros.position.set(ox, 0.02, oz);
    ros.scale.setScalar(sc);
    succulentsGroup.add(ros);
  }
  succulentsGroup.position.set(sx, sy, sz);
  succulentsGroup.visible = false;
  group.add(succulentsGroup);

  // 6. Miniature Brass Woodland Lantern ('lantern') at (-3.32, 1.88)
  const lanternGroup = new THREE.Group();
  const lx = -3.32, lz = 1.88;
  const ly = groundHeightAt(lx, lz) - 0.02;
  const brassLanternMat = new THREE.MeshStandardMaterial({color: 0xa6864c, roughness: 0.32, metalness: 0.78});
  const lanternGlassMat = new THREE.MeshStandardMaterial({
    color: 0xffe4a0,
    emissive: 0xffb84d,
    emissiveIntensity: 1.55,
    roughness: 0.2,
    transparent: true,
    opacity: 0.92
  });
  const lPad = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.33, 0.09, 10), basinStoneMat);
  lPad.position.y = 0.045;
  lanternGroup.add(lPad);
  const lBase = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.21, 0.08, 6), brassLanternMat);
  lBase.position.y = 0.13;
  lanternGroup.add(lBase);
  const lCore = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.34, 6), lanternGlassMat);
  lCore.position.y = 0.34;
  lanternGroup.add(lCore);
  const lCap = new THREE.Mesh(new THREE.ConeGeometry(0.23, 0.18, 6), brassLanternMat);
  lCap.position.y = 0.58;
  lCap.castShadow = true;
  lanternGroup.add(lCap);
  const lHalo = new THREE.Mesh(
    new THREE.PlaneGeometry(1.5, 1.5),
    new THREE.MeshBasicMaterial({
      map: glowTex,
      color: 0xffc870,
      transparent: true,
      opacity: 0.34,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    })
  );
  lHalo.rotation.x = -Math.PI / 2;
  lHalo.position.y = 0.06;
  lanternGroup.add(lHalo);
  const propLanternLight = new THREE.PointLight(0xffc266, 1.4, 4.4, 1.8);
  propLanternLight.position.set(0, 0.42, 0);
  lanternGroup.add(propLanternLight);

  lanternGroup.position.set(lx, ly, lz);
  lanternGroup.visible = false;
  group.add(lanternGroup);

  // 7. Coiled Woodland Snail Shell ('shell') at (0.22, 1.72)
  const shellGroup = new THREE.Group();
  const shx = 0.22, shz = 1.72;
  const shy = groundHeightAt(shx, shz) - 0.01;
  const shellMatA = new THREE.MeshStandardMaterial({color: 0xd8c3a2, roughness: 0.46, metalness: 0.04});
  const shellMatB = new THREE.MeshStandardMaterial({color: 0x9c6e46, roughness: 0.52, metalness: 0.04});
  const whorlDefs = [
    [0.0, 0.17, 0.0, 0.24, 0],
    [0.14, 0.19, -0.06, 0.17, 1],
    [0.22, 0.20, -0.03, 0.12, 0],
    [0.27, 0.21, 0.01, 0.075, 1]
  ];
  for (const [ox, oy, oz, rad, variant] of whorlDefs) {
    const wMesh = new THREE.Mesh(new THREE.SphereGeometry(rad, 12, 10), variant ? shellMatB : shellMatA);
    wMesh.position.set(ox, oy, oz);
    wMesh.scale.set(1.08, 0.92, 0.95);
    wMesh.castShadow = true;
    wMesh.receiveShadow = true;
    shellGroup.add(wMesh);
  }
  shellGroup.rotation.y = 0.65;
  shellGroup.position.set(shx, shy, shz);
  shellGroup.visible = false;
  group.add(shellGroup);

  return {
    group,
    crystalsGroup,
    mushroomsGroup,
    cairnGroup,
    waterdishGroup,
    waterRipple,
    waterRippleMat,
    succulentsGroup,
    lanternGroup,
    propLanternLight,
    shellGroup,
    crystalMat,
    crystalGlow
  };
}

export function buildPreyModel(shadowTex) {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const bodyMat = new THREE.MeshStandardMaterial({color: 0x628044, roughness: 0.48, metalness: 0.12});
  const wingMat = new THREE.MeshPhysicalMaterial({color: 0xeef8ff, transparent: true, opacity: 0.56, roughness: 0.1, side: THREE.DoubleSide});
  const eyeMat = new THREE.MeshStandardMaterial({color: 0x160908, roughness: 0.15});

  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.15, 0.26, 6, 10), bodyMat);
  torso.rotation.z = Math.PI / 2;
  torso.position.y = 0.22;
  torso.castShadow = true;
  body.add(torso);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 8), bodyMat);
  head.position.set(0.24, 0.24, 0);
  body.add(head);

  const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.044, 6, 6), eyeMat);
  eyeL.position.set(0.31, 0.28, 0.075);
  const eyeR = eyeL.clone();
  eyeR.position.z = -0.075;
  body.add(eyeL, eyeR);

  const wingGeo = new THREE.PlaneGeometry(0.30, 0.15);
  wingGeo.translate(-0.1, 0, 0);
  const wingL = new THREE.Mesh(wingGeo, wingMat);
  wingL.position.set(0.05, 0.35, 0.08);
  const wingR = new THREE.Mesh(wingGeo, wingMat);
  wingR.position.set(0.05, 0.35, -0.08);
  body.add(wingL, wingR);

  // 3D silk cocoon mesh that scales up smoothly while wrapped
  const cocoon = new THREE.Mesh(
    new THREE.SphereGeometry(0.34, 12, 10),
    new THREE.MeshStandardMaterial({color: 0xf1f2e4, roughness: 0.82, transparent: true, opacity: 0.88})
  );
  cocoon.scale.set(1.35, 0.9, 0.95);
  cocoon.position.y = 0.24;
  cocoon.visible = false;
  body.add(cocoon);

  const shadowDisc = new THREE.Mesh(
    new THREE.PlaneGeometry(0.86, 0.68),
    new THREE.MeshBasicMaterial({map: shadowTex, transparent: true, opacity: 0.45, depthWrite: false})
  );
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.025;
  root.add(shadowDisc);

  root.visible = false;
  return {root, body, torso, head, bodyMat, wingL, wingR, cocoon, shadowDisc};
}

export function buildVolumetricShafts() {
  const group = new THREE.Group();
  const c = document.createElement('canvas');
  c.width = 128; c.height = 256;
  const q = c.getContext('2d');
  // Feathered soft shaft both horizontally AND vertically
  const hg = q.createLinearGradient(0, 0, 128, 0);
  hg.addColorStop(0, 'rgba(255,255,255,0)');
  hg.addColorStop(0.28, 'rgba(255,255,255,0.45)');
  hg.addColorStop(0.5, 'rgba(255,255,255,0.9)');
  hg.addColorStop(0.72, 'rgba(255,255,255,0.45)');
  hg.addColorStop(1, 'rgba(255,255,255,0)');
  q.fillStyle = hg;
  q.fillRect(0, 0, 128, 256);

  q.globalCompositeOperation = 'destination-in';
  const vg = q.createLinearGradient(0, 0, 0, 256);
  vg.addColorStop(0, 'rgba(255,255,255,0.95)');
  vg.addColorStop(0.55, 'rgba(255,255,255,0.48)');
  vg.addColorStop(1, 'rgba(255,255,255,0)');
  q.fillStyle = vg;
  q.fillRect(0, 0, 128, 256);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    color: 0xf4ecbe,
    transparent: true,
    opacity: 0.14,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending
  });
  const geo = new THREE.PlaneGeometry(2.8, 6.8);
  const shafts = [
    [-3.1, 3.6, -1.5, -0.24, 0.25],
    [-0.4, 3.7, -1.2, -0.22, -0.15],
    [2.2, 3.6, -1.4, -0.24, 0.2],
    [4.4, 3.5, -1.7, -0.22, -0.25]
  ];
  for (const [x, y, z, rz, ry] of shafts) {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.rotation.set(0.08, ry, rz);
    m.renderOrder = 6;
    group.add(m);
  }
  return {group, mat};
}

export function buildFireflies3D(glowTex) {
  const count = 36;
  const positions = new Float32Array(count * 3);
  const seeds = new Float32Array(count * 3);
  const rand = makeSeededRandom(5512);
  for (let i = 0; i < count; i++) {
    const x = (rand() - 0.5) * 12.2;
    const y = 0.75 + rand() * 4.6;
    const z = (rand() - 0.5) * 6.2;
    positions[i * 3] = x;
    positions[i * 3 + 1] = y;
    positions[i * 3 + 2] = z;
    seeds[i * 3] = x;
    seeds[i * 3 + 1] = y;
    seeds[i * 3 + 2] = z;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const mat = new THREE.PointsMaterial({
    map: glowTex,
    color: 0xffe696,
    size: 0.36,
    sizeAttenuation: true,
    transparent: true,
    opacity: 0.82,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });
  const points = new THREE.Points(geo, mat);
  points.renderOrder = 8;
  return {points, geo, mat, seeds, count};
}

/**
 * 3D Vivarium Rim Heat Lamp + soft golden volumetric basking cone + moss heat pool.
 */
export function buildHeatLamp3D(glowTex) {
  const group = new THREE.Group();
  const bx = 0.85, bz = 0.12;
  const floorY = groundHeightAt(bx, bz);

  const housingMat = new THREE.MeshStandardMaterial({color: 0x262b28, roughness: 0.36, metalness: 0.74});
  const brassMat = new THREE.MeshStandardMaterial({color: 0xc29e5c, roughness: 0.28, metalness: 0.85});
  const bulbMat = new THREE.MeshStandardMaterial({
    color: 0xfff0c4,
    emissive: 0xffa638,
    emissiveIntensity: 0.0,
    roughness: 0.18
  });

  // Overhead dome mounted neatly inside top vivarium beam
  const lampHead = new THREE.Group();
  lampHead.position.set(bx, WORLD.height - 0.18, bz - 0.15);
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 0.28, 10), brassMat);
  collar.position.y = 0.22;
  const dome = new THREE.Mesh(new THREE.ConeGeometry(0.62, 0.56, 16, 1, true), housingMat);
  dome.material.side = THREE.DoubleSide;
  dome.position.y = -0.14;
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), bulbMat);
  bulb.position.y = -0.22;
  lampHead.add(collar, dome, bulb);
  group.add(lampHead);

  // Soft translucent golden basking beam cone
  const coneMat = new THREE.MeshBasicMaterial({
    color: 0xffc86a,
    transparent: true,
    opacity: 0.09,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide
  });
  const coneHeight = WORLD.height - 0.45 - floorY;
  const beamCone = new THREE.Mesh(new THREE.ConeGeometry(2.35, coneHeight, 18, 1, true), coneMat);
  beamCone.position.set(bx, floorY + coneHeight * 0.5, bz);
  beamCone.renderOrder = 7;
  beamCone.visible = false;
  group.add(beamCone);

  // Warm basking spotlight pool on the moss clearing
  const poolMat = new THREE.MeshBasicMaterial({
    map: glowTex,
    color: 0xffc864,
    transparent: true,
    opacity: 0.28,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const heatPool = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 3.4), poolMat);
  heatPool.rotation.x = -Math.PI / 2;
  heatPool.position.set(bx, floorY + 0.055, bz);
  heatPool.renderOrder = 5;
  heatPool.visible = false;
  group.add(heatPool);

  const heatLight = new THREE.PointLight(0xffb858, 0, 9.5, 1.5);
  heatLight.position.set(bx, WORLD.height - 0.7, bz);
  group.add(heatLight);

  function setActive(on, timeSec = 0) {
    beamCone.visible = on;
    heatPool.visible = on;
    bulbMat.emissiveIntensity = on ? 2.2 : 0.0;
    const pulse = on ? 0.95 + Math.sin(timeSec * 3.1) * 0.05 : 0;
    heatLight.intensity = on ? 3.2 * pulse : 0;
    coneMat.opacity = on ? 0.085 * pulse : 0;
    poolMat.opacity = on ? 0.30 * pulse : 0;
  }

  return {group, setActive, heatLight};
}

/**
 * Small organic dried husks/crumbs that appear gradually as terrarium cleanliness drops
 * and disappear immediately when the player cleans the vivarium.
 */
export function buildLitter3D() {
  const spots = [
    [-1.4, 0.85], [0.95, 1.25], [3.1, 0.45], [-0.45, -0.75],
    [2.1, -0.65], [-2.2, 1.55], [1.45, 0.35], [-1.1, -1.2]
  ];
  const geo = new THREE.DodecahedronGeometry(0.08, 0);
  const mat = new THREE.MeshStandardMaterial({color: 0x5c4b3a, roughness: 0.92, metalness: 0.0});
  const mesh = new THREE.InstancedMesh(geo, mat, spots.length);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < spots.length; i++) {
    const [x, z] = spots[i];
    dummy.position.set(x, groundHeightAt(x, z) + 0.035, z);
    dummy.rotation.set(i * 0.8, i * 1.4, i * 0.5);
    dummy.scale.set(1.2, 0.42, 0.85);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
  }
  mesh.instanceMatrix.needsUpdate = true;
  mesh.count = 0;
  mesh.castShadow = false;
  mesh.receiveShadow = true;
  return {mesh, maxCount: spots.length};
}

/**
 * Interactive glowing 3D Firefly Orb target for the "Огоньки" mini-game.
 */
export function buildMiniGameFirefly3D(glowTex) {
  const root = new THREE.Group();
  const coreMat = new THREE.MeshStandardMaterial({
    color: 0xfff8cc,
    emissive: 0xffd24c,
    emissiveIntensity: 2.2,
    roughness: 0.12
  });
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), coreMat);
  root.add(core);

  const wingMat = new THREE.MeshBasicMaterial({
    color: 0xfffbe6,
    transparent: true,
    opacity: 0.72,
    side: THREE.DoubleSide
  });
  const wingGeo = new THREE.PlaneGeometry(0.32, 0.14);
  wingGeo.translate(0.14, 0, 0);
  const wingL = new THREE.Mesh(wingGeo, wingMat);
  const wingR = new THREE.Mesh(wingGeo, wingMat);
  wingR.rotation.y = Math.PI;
  root.add(wingL, wingR);

  const haloMat = new THREE.MeshBasicMaterial({
    map: glowTex,
    color: 0xffe066,
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide
  });
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(1.45, 1.45), haloMat);
  halo.renderOrder = 11;
  root.add(halo);

  const light = new THREE.PointLight(0xffd65c, 2.4, 5.5, 1.6);
  root.add(light);

  // Generous invisible click/tap sphere so catching fireflies feels crisp & rewarding
  const hitProxy = new THREE.Mesh(
    new THREE.SphereGeometry(0.76, 8, 8),
    new THREE.MeshBasicMaterial({visible: false})
  );
  hitProxy.userData.kind = 'firefly';
  root.add(hitProxy);

  root.visible = false;
  return {root, wingL, wingR, halo, hitProxy, light};
}

/**
 * Builds composite 3D interactive botanical plants grounded cleanly on the moss floor:
 * - Mimosa pudica & Shy-Fern: articulated paired leaflets that fold tightly inward & droop on click
 * - Moon Bellflower: 5-petal luminous blossoms with dew halo that cycle colors & glow on click
 * - Chameleon Oxalis Clover: tri-leaflet clover that both folds its leaves AND shifts jewel-tone colors
 */
export function buildInteractivePlants3D(glowTex) {
  const group = new THREE.Group();
  const plantsById = {};
  const hitProxies = [];

  // Shared procedural botanical geometries
  const rootMoundGeo = new THREE.SphereGeometry(0.28, 10, 8);
  const rootMat = new THREE.MeshStandardMaterial({color: 0x3b5835, roughness: 0.94, metalness: 0.0});
  const stemMat = new THREE.MeshStandardMaterial({color: 0x3c693b, roughness: 0.84, metalness: 0.02});

  // Tapered diamond-blade leaflet pivoted cleanly at its base (0, 0, 0) extending along +X
  const mimosaLeafShape = new THREE.Shape();
  mimosaLeafShape.moveTo(0, 0);
  mimosaLeafShape.quadraticCurveTo(0.11, 0.048, 0.25, 0.0);
  mimosaLeafShape.quadraticCurveTo(0.11, -0.048, 0, 0);
  const mimosaLeafGeo = new THREE.ShapeGeometry(mimosaLeafShape, 4);
  mimosaLeafGeo.rotateX(-Math.PI / 2);

  // Heart-shaped triangular oxalis clover leaflet pivoted at its stem base (0, 0, 0) with upward (+Y) normal
  const cloverShape = new THREE.Shape();
  cloverShape.moveTo(0, 0);
  cloverShape.quadraticCurveTo(0.16, 0.14, 0.12, 0.26);
  cloverShape.quadraticCurveTo(0.04, 0.30, 0, 0.23);
  cloverShape.quadraticCurveTo(-0.04, 0.30, -0.12, 0.26);
  cloverShape.quadraticCurveTo(-0.16, 0.14, 0, 0);
  const cloverLeafGeo = new THREE.ShapeGeometry(cloverShape, 5);
  cloverLeafGeo.rotateX(-Math.PI / 2);

  // Sculpted curved bellflower petal pivoted at calyx base (0, 0, 0) extending upward along +Y
  const petalShape = new THREE.Shape();
  petalShape.moveTo(0, 0);
  petalShape.quadraticCurveTo(0.12, 0.14, 0.09, 0.30);
  petalShape.quadraticCurveTo(0, 0.38, -0.09, 0.30);
  petalShape.quadraticCurveTo(-0.12, 0.14, 0, 0);
  const petalGeo = new THREE.ShapeGeometry(petalShape, 5);

  const budGeo = new THREE.SphereGeometry(0.075, 9, 8);
  const stamenGeo = new THREE.SphereGeometry(0.06, 8, 8);
  const baseLeafGeo = new THREE.ConeGeometry(0.14, 0.42, 5);
  baseLeafGeo.rotateX(Math.PI / 2);
  baseLeafGeo.translate(0, 0, 0.2);

  for (const spec of INTERACTIVE_PLANT_SPECS) {
    const root = new THREE.Group();
    const gy = groundHeightAt(spec.x, spec.z);
    root.position.set(spec.x, gy - 0.02, spec.z);
    root.scale.setScalar(spec.scale);
    group.add(root);

    // Grounded mossy root mound (bottom-center grounded, never floating)
    const mound = new THREE.Mesh(rootMoundGeo, rootMat);
    mound.scale.set(1.15, 0.34, 1.15);
    mound.position.y = 0.04;
    mound.receiveShadow = true;
    root.add(mound);

    const basePal = spec.palettes[0];
    const leafMat = new THREE.MeshPhysicalMaterial({
      color: basePal.leafHex,
      emissive: basePal.emissiveHex,
      emissiveIntensity: spec.kind === 'chroma' ? 0.32 : 0.04,
      roughness: spec.kind === 'chroma' ? 0.28 : 0.46,
      metalness: 0.02,
      clearcoat: spec.kind === 'chroma' ? 0.55 : 0.22,
      clearcoatRoughness: 0.35,
      side: THREE.DoubleSide
    });
    const accentMat = new THREE.MeshStandardMaterial({
      color: basePal.accentHex,
      emissive: basePal.emissiveHex,
      emissiveIntensity: spec.kind === 'chroma' ? 0.65 : 0.1,
      roughness: 0.48,
      metalness: 0.04
    });

    const stemPivots = [];
    const leaflets = [];
    const petals = [];
    let glowHalo = null;
    let glowHaloMat = null;

    if (spec.kind === 'mimosa') {
      const frondCount = 3;
      const frondGeo = new THREE.CylinderGeometry(0.014, 0.026, 0.92, 6);
      frondGeo.translate(0, 0.46, 0);

      for (let f = 0; f < frondCount; f++) {
        const azimuth = (f / frondCount) * Math.PI * 2 + (spec.id === 'mimosa-left' ? 0.35 : -0.4);
        const pivot = new THREE.Group();
        pivot.position.set(0, 0.05, 0);
        pivot.rotation.y = azimuth;
        const basePitch = 0.58 + (f % 2) * 0.14;
        pivot.rotation.x = basePitch;
        root.add(pivot);

        const stem = new THREE.Mesh(frondGeo, stemMat);
        stem.castShadow = true;
        pivot.add(stem);

        // Paired articulated pinnate leaflets along the rachis
        const pairCount = 6;
        for (let pIdx = 0; pIdx < pairCount; pIdx++) {
          const t = 0.24 + (pIdx / (pairCount - 1)) * 0.68;
          const yPos = t * 0.9;
          const env = Math.sin(Math.pow(t, 0.78) * Math.PI);
          const sc = 0.72 + env * 0.62;

          for (const side of [-1, 1]) {
            const lfPivot = new THREE.Group();
            lfPivot.position.set(side * 0.016, yPos, 0);
            lfPivot.scale.set(side * sc, sc, sc);
            const baseRoll = 0.14;
            const baseYaw = -0.18;
            lfPivot.rotation.z = baseRoll;
            lfPivot.rotation.y = baseYaw;

            const lfMesh = new THREE.Mesh(mimosaLeafGeo, leafMat);
            lfMesh.castShadow = true;
            lfPivot.add(lfMesh);
            pivot.add(lfPivot);

            leaflets.push({
              pivot: lfPivot,
              side,
              idx: pIdx,
              baseRoll,
              baseYaw
            });
          }
        }

        // Cute fuzzy dusty-pink mimosa blossom pom-pom bud on each stem
        const bud = new THREE.Mesh(budGeo, accentMat);
        bud.position.set(0, 0.95, 0.03);
        pivot.add(bud);

        stemPivots.push({pivot, basePitch, azimuth, idx: f});
      }
    } else if (spec.kind === 'chroma') {
      // Dark velvety rosette leaves at base (contrasting roughness 0.80 vs glossy clearcoat petals 0.28)
      const baseLeafMat = new THREE.MeshStandardMaterial({
        color: 0x2e5b3f,
        roughness: 0.82,
        metalness: 0.02
      });
      for (let b = 0; b < 6; b++) {
        const ang = (b / 6) * Math.PI * 2 + 0.25;
        const bl = new THREE.Mesh(baseLeafGeo, baseLeafMat);
        bl.position.set(0, 0.08, 0);
        bl.rotation.y = ang;
        bl.rotation.x = 0.28;
        bl.scale.set(1.0, 0.35, 1.0);
        root.add(bl);
      }

      const stalkHeights = [0.76, 0.96, 0.68];
      const stalkAngles = [-0.55, 1.5, 3.65];
      for (let sIdx = 0; sIdx < stalkHeights.length; sIdx++) {
        const h = stalkHeights[sIdx];
        const pivot = new THREE.Group();
        pivot.position.set(0, 0.06, 0);
        pivot.rotation.y = stalkAngles[sIdx];
        const basePitch = 0.22 + (sIdx === 1 ? -0.08 : 0.14);
        pivot.rotation.x = basePitch;
        root.add(pivot);

        const stalkGeo = new THREE.CylinderGeometry(0.015, 0.024, h, 6);
        stalkGeo.translate(0, h * 0.5, 0);
        const stalk = new THREE.Mesh(stalkGeo, stemMat);
        stalk.castShadow = true;
        pivot.add(stalk);

        const bloomHead = new THREE.Group();
        bloomHead.position.set(0, h, 0);
        bloomHead.rotation.x = -0.35;
        pivot.add(bloomHead);

        // Glowing central stamen
        const stamen = new THREE.Mesh(stamenGeo, accentMat);
        stamen.position.y = 0.08;
        bloomHead.add(stamen);

        // 5 sculpted fluted petals fanning radially
        for (let k = 0; k < 5; k++) {
          const pPivot = new THREE.Group();
          pPivot.rotation.y = (k / 5) * Math.PI * 2;
          const baseTilt = 0.58;
          pPivot.rotation.x = baseTilt;
          const petalMesh = new THREE.Mesh(petalGeo, leafMat);
          petalMesh.scale.setScalar(sIdx === 1 ? 1.12 : 0.92);
          petalMesh.castShadow = true;
          pPivot.add(petalMesh);
          bloomHead.add(pPivot);
          petals.push({pivot: pPivot, baseTilt, idx: k});
        }

        stemPivots.push({pivot, basePitch, azimuth: stalkAngles[sIdx], idx: sIdx});
      }

      if (glowTex) {
        glowHaloMat = new THREE.MeshBasicMaterial({
          map: glowTex,
          color: basePal.emissiveHex,
          transparent: true,
          opacity: 0.28,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide
        });
        glowHalo = new THREE.Mesh(new THREE.PlaneGeometry(1.45, 1.45), glowHaloMat);
        glowHalo.position.set(0, 0.86, 0);
        glowHalo.renderOrder = 8;
        root.add(glowHalo);
      }
    } else {
      // Hybrid Chameleon Oxalis Clover: 5 arched petioles, each with 3 articulated triangular leaves
      const petioleConfigs = [
        {h: 0.66, az: 0.2, tilt: 0.22},
        {h: 0.56, az: 1.5, tilt: 0.34},
        {h: 0.62, az: 2.7, tilt: 0.28},
        {h: 0.52, az: 4.0, tilt: 0.36},
        {h: 0.72, az: 5.2, tilt: 0.16}
      ];
      for (let i = 0; i < petioleConfigs.length; i++) {
        const cfg = petioleConfigs[i];
        const pivot = new THREE.Group();
        pivot.position.set(0, 0.05, 0);
        pivot.rotation.y = cfg.az;
        pivot.rotation.x = cfg.tilt;
        root.add(pivot);

        const stGeo = new THREE.CylinderGeometry(0.011, 0.018, cfg.h, 5);
        stGeo.translate(0, cfg.h * 0.5, 0);
        const st = new THREE.Mesh(stGeo, stemMat);
        st.castShadow = true;
        pivot.add(st);

        const crown = new THREE.Group();
        crown.position.set(0, cfg.h, 0);
        crown.rotation.x = -cfg.tilt * 0.75;
        pivot.add(crown);

        for (let k = 0; k < 3; k++) {
          const lfPivot = new THREE.Group();
          lfPivot.rotation.y = (k / 3) * Math.PI * 2;
          const baseTilt = 0.16;
          lfPivot.rotation.x = baseTilt;
          const lf = new THREE.Mesh(cloverLeafGeo, leafMat);
          lf.castShadow = true;
          lfPivot.add(lf);
          crown.add(lfPivot);
          leaflets.push({
            pivot: lfPivot,
            side: 1,
            idx: k,
            baseTilt,
            isClover: true
          });
        }

        // Tiny bright stamen dot at clover crown
        const dot = new THREE.Mesh(stamenGeo, accentMat);
        dot.scale.setScalar(0.55);
        dot.position.y = 0.025;
        crown.add(dot);

        stemPivots.push({pivot, basePitch: cfg.tilt, azimuth: cfg.az, idx: i});
      }
    }

    // Dedicated simplified invisible raycast collider (fast O(1) hit testing!)
    const hitProxy = new THREE.Mesh(
      new THREE.CylinderGeometry(spec.radius, spec.radius * 0.85, 1.15, 8),
      new THREE.MeshBasicMaterial({visible: false})
    );
    hitProxy.position.y = 0.56;
    hitProxy.userData = {kind: 'plant', plantId: spec.id};
    root.add(hitProxy);
    hitProxies.push(hitProxy);

    plantsById[spec.id] = {
      spec,
      root,
      leafMat,
      accentMat,
      stemPivots,
      leaflets,
      petals,
      glowHalo,
      glowHaloMat,
      hitProxy
    };
  }

  return {group, plantsById, hitProxies};
}

