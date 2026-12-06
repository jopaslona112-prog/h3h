import * as THREE from '../../cosmic/vendor/three.module.js';
import {clamp} from './catalog.mjs';
import {
  CORNER_IDS,
  CORNER_DEFS,
  MAX_TRAIL_SEGMENTS,
  MAX_CORNER_SEGMENTS,
  buildCornerWebGeometryData,
  extractTrailSegments
} from './silk-web.mjs';

const _vA = new THREE.Vector3();
const _vB = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _quat = new THREE.Quaternion();
const _dummy = new THREE.Object3D();
const _colFresh = new THREE.Color();
const _colSettled = new THREE.Color();
const _colTmp = new THREE.Color();

function createCornerVeilTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const q = c.getContext('2d');
  // Soft corner gossamer mist that fades completely to 0 BEFORE u+v=0.68 so zero triangle edge is ever visible!
  const g = q.createRadialGradient(4, 4, 2, 4, 4, 72);
  g.addColorStop(0, 'rgba(244, 252, 248, 0.72)');
  g.addColorStop(0.36, 'rgba(232, 246, 240, 0.30)');
  g.addColorStop(0.72, 'rgba(218, 238, 232, 0.07)');
  g.addColorStop(1, 'rgba(218, 238, 232, 0)');
  q.fillStyle = g;
  q.fillRect(0, 0, 128, 128);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function writeStrandInstance(mesh, index, ax, ay, az, bx, by, bz, radiusScale = 1) {
  _vA.set(ax, ay, az);
  _vB.set(bx, by, bz);
  _dir.subVectors(_vB, _vA);
  const len = _dir.length();
  if (len < 1e-4) {
    _dummy.position.set(0, -99, 0);
    _dummy.scale.set(0, 0, 0);
    _dummy.updateMatrix();
    mesh.setMatrixAt(index, _dummy.matrix);
    return;
  }
  _dummy.position.copy(_vA).addScaledVector(_dir, 0.5);
  _quat.setFromUnitVectors(_up, _dir.normalize());
  _dummy.quaternion.copy(_quat);
  _dummy.scale.set(radiusScale, len, radiusScale);
  _dummy.updateMatrix();
  mesh.setMatrixAt(index, _dummy.matrix);
}

/**
 * Creates a zero-allocation, pre-pooled 3D procedural silk renderer for:
 * 1. Visible gossamer trail strands left behind by the spider
 * 2. Layered 3D corner cobwebs that gradually fill all four corners of the vivarium
 * 3. Translucent corner gossamer veils + subtle glistening silk dew nodes
 */
export function createProceduralSilk3D() {
  const group = new THREE.Group();

  // Shared 5-sided slender 3D silk cylinder (true volumetric thickness at every camera angle!)
  const trailGeo = new THREE.CylinderGeometry(0.014, 0.014, 1, 5, 1, true);
  const trailMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xdcf4ec,
    emissiveIntensity: 0.56,
    roughness: 0.20,
    metalness: 0.06,
    transparent: true,
    opacity: 0.90,
    depthWrite: false
  });
  const trailMesh = new THREE.InstancedMesh(trailGeo, trailMat, MAX_TRAIL_SEGMENTS);
  trailMesh.count = 0;
  trailMesh.frustumCulled = false;
  trailMesh.renderOrder = 7;
  trailMesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(MAX_TRAIL_SEGMENTS * 3), 3);
  group.add(trailMesh);

  const cornerCap = MAX_CORNER_SEGMENTS + 220;
  const cornerGeo = new THREE.CylinderGeometry(0.0095, 0.0095, 1, 5, 1, true);
  const cornerMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xcde9e2,
    emissiveIntensity: 0.44,
    roughness: 0.26,
    metalness: 0.05,
    transparent: true,
    opacity: 0.74,
    depthWrite: false
  });
  const cornerMesh = new THREE.InstancedMesh(cornerGeo, cornerMat, cornerCap);
  cornerMesh.count = 0;
  cornerMesh.frustumCulled = false;
  cornerMesh.renderOrder = 7;
  cornerMesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cornerCap * 3), 3);
  group.add(cornerMesh);

  // Subtle glistening silk dew nodes on mature corner webs
  const maxDew = 40;
  const dewGeo = new THREE.SphereGeometry(0.032, 6, 5);
  const dewMat = new THREE.MeshPhysicalMaterial({
    color: 0xf4fcfb,
    emissive: 0xb8e6e2,
    emissiveIntensity: 0.42,
    roughness: 0.06,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.86,
    depthWrite: false
  });
  const dewMesh = new THREE.InstancedMesh(dewGeo, dewMat, maxDew);
  dewMesh.count = 0;
  dewMesh.frustumCulled = false;
  dewMesh.renderOrder = 8;
  group.add(dewMesh);

  // Soft translucent cobweb veil triangles tucked into the 4 vivarium corners for atmospheric volumetric depth
  const veilTex = createCornerVeilTexture();
  const veils = {};
  for (const id of CORNER_IDS) {
    const def = CORNER_DEFS[id];
    const [ox, oy, oz] = def.apex;
    const pA = [ox + def.axisA[0] * def.spanA, oy + def.axisA[1] * def.spanA, oz + def.axisA[2] * def.spanA];
    const pB = [ox + def.axisB[0] * def.spanB, oy + def.axisB[1] * def.spanB, oz + def.axisB[2] * def.spanB];
    const pC = [ox + def.axisC[0] * def.spanC, oy + def.axisC[1] * def.spanC, oz + def.axisC[2] * def.spanC];

    // Three delicate corner pocket facets (AB, AC, BC) sharing the corner apex
    const verts = new Float32Array([
      ox, oy, oz, pA[0], pA[1], pA[2], pB[0], pB[1], pB[2],
      ox, oy, oz, pA[0], pA[1], pA[2], pC[0], pC[1], pC[2],
      ox, oy, oz, pB[0], pB[1], pB[2], pC[0], pC[1], pC[2]
    ]);
    const uvs = new Float32Array([
      0, 0, 1, 0, 0, 1,
      0, 0, 1, 0, 0, 1,
      0, 0, 1, 0, 0, 1
    ]);
    const vGeo = new THREE.BufferGeometry();
    vGeo.setAttribute('position', new THREE.BufferAttribute(verts, 3));
    vGeo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    vGeo.computeVertexNormals();

    const vMat = new THREE.MeshBasicMaterial({
      map: veilTex,
      color: 0xeaf6f1,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    const vMesh = new THREE.Mesh(vGeo, vMat);
    vMesh.renderOrder = 6;
    vMesh.visible = false;
    group.add(vMesh);
    veils[id] = {mesh: vMesh, mat: vMat};
  }

  let lastCornerSignature = '';
  let paletteFreshHex = 0xf5fcf8;
  let paletteSettledHex = 0xb8cfc6;

  function applyBiomeTint(biome, lighting) {
    const isNight = lighting === 'night';
    if (biome === 'amber') {
      paletteFreshHex = isNight ? 0xf6dfc0 : 0xfff3de;
      paletteSettledHex = isNight ? 0xb59574 : 0xd2b792;
      trailMat.emissive.setHex(isNight ? 0xe0ba84 : 0xf2d9a8);
      cornerMat.emissive.setHex(isNight ? 0xd2a874 : 0xe4c694);
    } else if (biome === 'moon') {
      paletteFreshHex = isNight ? 0xdcf0ff : 0xeaf5ff;
      paletteSettledHex = isNight ? 0x8aa8d6 : 0xa5bede;
      trailMat.emissive.setHex(isNight ? 0xa6ceff : 0xbfd9ff);
      cornerMat.emissive.setHex(isNight ? 0x90baff : 0xb2cdf5);
    } else {
      paletteFreshHex = isNight ? 0xdbf4ec : 0xf5fcf8;
      paletteSettledHex = isNight ? 0x8db2a8 : 0xb8cfc6;
      trailMat.emissive.setHex(isNight ? 0xa4ded2 : 0xd0efe6);
      cornerMat.emissive.setHex(isNight ? 0x94cfc4 : 0xc6e6dc);
    }
    trailMat.emissiveIntensity = isNight ? 0.62 : 0.44;
    cornerMat.emissiveIntensity = isNight ? 0.56 : 0.38;
    for (const id of CORNER_IDS) {
      veils[id].mat.color.setHex(paletteFreshHex);
    }
    // Force re-tint on next corner refresh
    lastCornerSignature = '';
  }

  function updateCorners(corners) {
    const sig = CORNER_IDS.map((id) => Math.round(clamp(corners[id] || 0, 0, 1) * 80)).join(':');
    if (sig === lastCornerSignature) return;
    lastCornerSignature = sig;

    _colFresh.setHex(paletteFreshHex);
    _colSettled.setHex(paletteSettledHex);

    let segIdx = 0;
    let dewIdx = 0;
    for (const id of CORNER_IDS) {
      const density = clamp(Number(corners[id]) || 0, 0, 1);
      const veil = veils[id];
      if (density < 0.06) {
        veil.mesh.visible = false;
      } else {
        veil.mesh.visible = true;
        veil.mat.opacity = clamp(density * 0.16, 0.01, 0.16);
      }

      const data = buildCornerWebGeometryData(id, density);
      for (let i = 0; i < data.segments.length && segIdx < cornerCap; i++) {
        const [ax, ay, az, bx, by, bz, strength] = data.segments[i];
        writeStrandInstance(cornerMesh, segIdx, ax, ay, az, bx, by, bz, 0.72 + strength * 0.52);
        _colTmp.copy(_colSettled).lerp(_colFresh, clamp(strength, 0, 1));
        cornerMesh.setColorAt(segIdx, _colTmp);
        segIdx++;
      }
      for (let i = 0; i < data.dewPoints.length && dewIdx < maxDew; i++) {
        const [dx, dy, dz, sc] = data.dewPoints[i];
        _dummy.position.set(dx, dy, dz);
        _dummy.rotation.set(0, 0, 0);
        _dummy.scale.setScalar(sc);
        _dummy.updateMatrix();
        dewMesh.setMatrixAt(dewIdx, _dummy.matrix);
        dewIdx++;
      }
    }

    cornerMesh.count = segIdx;
    cornerMesh.instanceMatrix.needsUpdate = true;
    if (cornerMesh.instanceColor) cornerMesh.instanceColor.needsUpdate = true;

    dewMesh.count = dewIdx;
    dewMesh.instanceMatrix.needsUpdate = true;
  }

  function updateTrails(silkState, liveSpinneretPos, timeSec, reduced, surfaceHeightFn = null) {
    const segs = extractTrailSegments(silkState, liveSpinneretPos, surfaceHeightFn);
    _colFresh.setHex(paletteFreshHex);
    _colSettled.setHex(paletteSettledHex);

    const shimmer = reduced ? 0 : Math.sin(timeSec * 3.1) * 0.06;
    const count = Math.min(segs.length, MAX_TRAIL_SEGMENTS);
    for (let i = 0; i < count; i++) {
      const [ax, ay, az, bx, by, bz, freshness] = segs[i];
      writeStrandInstance(trailMesh, i, ax, ay, az, bx, by, bz, 0.72 + freshness * 0.55);
      _colTmp.copy(_colSettled).lerp(_colFresh, clamp(freshness + shimmer, 0, 1));
      trailMesh.setColorAt(i, _colTmp);
    }
    trailMesh.count = count;
    trailMesh.instanceMatrix.needsUpdate = true;
    if (trailMesh.instanceColor) trailMesh.instanceColor.needsUpdate = true;
    return count;
  }

  function dispose() {
    veilTex.dispose();
  }

  return {
    group,
    applyBiomeTint,
    updateCorners,
    updateTrails,
    dispose
  };
}
