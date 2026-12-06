import {clamp, WEB} from './catalog.mjs';

export const WORLD = {
  width: 14.4,
  depth: 8.4,
  height: 6.8,
  halfW: 7.2,
  halfD: 4.2,
  stageHalfW: 6.2,
  floorMinZ: -1.85,
  floorMaxZ: 2.05,
  webZ: -0.35
};

export const CAMERA_BOUNDS = {
  minAzimuth: -1.15,
  maxAzimuth: 1.15,
  minPolar: 0.52,
  maxPolar: 1.44,
  minDistance: 3.1,
  maxDistance: 20.5
};

export const CAMERA_PRESETS = {
  overview: {azimuth: 0.06, polar: 1.18, distance: 15.8, targetY: 1.65},
  closeup: {azimuth: 0.34, polar: 1.24, distance: 5.8, targetY: 0.65},
  macro: {azimuth: 0.22, polar: 1.28, distance: 3.7, targetY: 0.42},
  top: {azimuth: -0.16, polar: 0.66, distance: 15.8, targetY: 1.05}
};

function makeTerrainRand(seed = 2025) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function groundHeightAt(x, z) {
  const nx = Number.isFinite(x) ? x : 0;
  const nz = Number.isFinite(z) ? z : 0;
  // Natural mossy clearing mounds & hollows so uneven-terrain limb stepping reads clearly
  const undulation =
    Math.sin(nx * 0.56 + 0.4) * 0.11 +
    Math.cos(nz * 0.84 - 0.3) * 0.09 +
    Math.sin((nx * 1.15 - nz * 0.95) * 0.95) * 0.065;
  // Natural mossy embankments rising smoothly toward back, left, and right perimeter walls
  const backRise = Math.max(0, (-nz - 1.75) / 2.45);
  const sideRise = Math.max(0, (Math.abs(nx) - 4.75) / 2.45);
  const frontLip = Math.max(0, (nz - 3.2) / 1.2) * 0.14;
  const bank = backRise * backRise * 1.15 + sideRise * sideRise * 0.85 + frontLip;
  return Math.max(0.02, 0.20 + undulation + bank);
}

// Shared deterministic 3D moss pillows & river pebbles used by BOTH visual meshes and spider foot IK!
export const TERRAIN_MOSS_CUSHIONS = (() => {
  const rand = makeTerrainRand(5101);
  const list = [];
  for (let i = 0; i < 68; i++) {
    const x = (rand() - 0.5) * 12.2;
    const z = (rand() - 0.5) * 6.5;
    const s = 0.72 + rand() * 1.22;
    const rx = 0.28 * s * 1.35;
    const ry = 0.28 * s * 0.48;
    const rz = 0.28 * s * 1.18;
    list.push({
      x,
      z,
      baseY: groundHeightAt(x, z) - 0.04,
      rx,
      ry,
      rz,
      rMax: Math.max(rx, rz),
      scaleX: s * 1.35,
      scaleY: s * 0.48,
      scaleZ: s * 1.18,
      rotX: (rand() - 0.5) * 0.14,
      rotY: rand() * Math.PI * 2,
      rotZ: (rand() - 0.5) * 0.14,
      tintMix: rand()
    });
  }
  return list;
})();

export const TERRAIN_PEBBLES = (() => {
  const rand = makeTerrainRand(6203);
  const list = [];
  for (let i = 0; i < 34; i++) {
    const x = (rand() - 0.5) * 11.8;
    const z = -1.95 + rand() * 4.65;
    const s = 0.62 + rand() * 1.12;
    const rx = 0.15 * s * 1.38;
    const ry = 0.15 * s * 0.54;
    const rz = 0.15 * s * 1.05;
    list.push({
      x,
      z,
      baseY: groundHeightAt(x, z) + 0.01,
      rx,
      ry,
      rz,
      rMax: Math.max(rx, rz),
      scaleX: s * 1.38,
      scaleY: s * 0.54,
      scaleZ: s * 1.05,
      rotX: rand() * 0.35,
      rotY: rand() * Math.PI,
      rotZ: rand() * 0.35
    });
  }
  return list;
})();

/**
 * Exact walkable 3D surface elevation at world (x, z), combining sculpted terrain
 * undulation with every visible moss cushion pillow and river pebble dome.
 */
export function surfaceHeightAt(x, z) {
  const nx = Number.isFinite(x) ? x : 0;
  const nz = Number.isFinite(z) ? z : 0;
  let h = groundHeightAt(nx, nz);

  for (let i = 0; i < TERRAIN_MOSS_CUSHIONS.length; i++) {
    const c = TERRAIN_MOSS_CUSHIONS[i];
    const dx = nx - c.x;
    const dz = nz - c.z;
    if (dx * dx + dz * dz >= c.rMax * c.rMax) continue;
    const d2 = (dx / c.rx) ** 2 + (dz / c.rz) ** 2;
    if (d2 < 1) {
      const domeY = c.baseY + c.ry * Math.sqrt(1 - d2);
      if (domeY > h) h = domeY;
    }
  }

  for (let i = 0; i < TERRAIN_PEBBLES.length; i++) {
    const p = TERRAIN_PEBBLES[i];
    const dx = nx - p.x;
    const dz = nz - p.z;
    if (dx * dx + dz * dz >= p.rMax * p.rMax) continue;
    const d2 = (dx / p.rx) ** 2 + (dz / p.rz) ** 2;
    if (d2 < 1) {
      const topY = p.baseY + p.ry * Math.sqrt(1 - d2);
      if (topY > h) h = topY;
    }
  }

  return h;
}

/**
 * Unit surface normal at world (x, z) via central differences over surfaceHeightAt.
 */
export function surfaceNormalAt(x, z, eps = 0.22) {
  const nx = Number.isFinite(x) ? x : 0;
  const nz = Number.isFinite(z) ? z : 0;
  const hL = surfaceHeightAt(nx - eps, nz);
  const hR = surfaceHeightAt(nx + eps, nz);
  const hD = surfaceHeightAt(nx, nz - eps);
  const hU = surfaceHeightAt(nx, nz + eps);
  const gx = (hL - hR) / (2 * eps);
  const gz = (hD - hU) / (2 * eps);
  const inv = 1 / Math.hypot(gx, 1, gz);
  return {x: gx * inv, y: inv, z: gz * inv};
}

export function simToWorld3D(x, y, jump = 0, species = 'jumper') {
  const sx = clamp(Number.isFinite(x) ? x : 576, 0, 1152);
  const sy = clamp(Number.isFinite(y) ? y : 540, 0, 704);
  const sj = Math.max(0, Number.isFinite(jump) ? jump : 0);
  const wx = ((sx - 576) / 576) * WORLD.stageHalfW;

  if (species === 'weaver' && sy < 485) {
    const tY = clamp((550 - sy) / 420, 0, 1);
    const wy = 0.55 + tY * 4.65 + (sj / 75) * 1.4;
    const wz = WORLD.webZ + Math.sin((sx - WEB.x) * 0.008) * 0.12;
    return {x: wx, y: wy, z: wz};
  }

  const tZ = clamp((sy - 475) / 100, 0, 1);
  const wz = WORLD.floorMinZ + tZ * (WORLD.floorMaxZ - WORLD.floorMinZ);
  const floorY = surfaceHeightAt(wx, wz);
  const wy = floorY + (sj / 75) * 1.95;
  return {x: wx, y: wy, z: wz};
}

export function worldToSim2D(wx, wy, wz, species = 'jumper') {
  const sx = clamp(576 + ((Number.isFinite(wx) ? wx : 0) / WORLD.stageHalfW) * 576, 60, 1092);
  if (species === 'weaver' && Number.isFinite(wy) && wy > 1.05) {
    const tY = clamp((wy - 0.55) / 4.65, 0, 1);
    const sy = clamp(550 - tY * 420, 145, 550);
    return {x: sx, y: sy};
  }
  const tZ = clamp(((Number.isFinite(wz) ? wz : 0) - WORLD.floorMinZ) / (WORLD.floorMaxZ - WORLD.floorMinZ), 0, 1);
  const sy = clamp(475 + tZ * 100, 480, 572);
  return {x: sx, y: sy};
}

export function clampCameraAngles(azimuth, polar, distance) {
  return {
    azimuth: clamp(Number.isFinite(azimuth) ? azimuth : 0, CAMERA_BOUNDS.minAzimuth, CAMERA_BOUNDS.maxAzimuth),
    polar: clamp(Number.isFinite(polar) ? polar : CAMERA_PRESETS.overview.polar, CAMERA_BOUNDS.minPolar, CAMERA_BOUNDS.maxPolar),
    distance: clamp(Number.isFinite(distance) ? distance : CAMERA_PRESETS.overview.distance, CAMERA_BOUNDS.minDistance, CAMERA_BOUNDS.maxDistance)
  };
}

const BIOME_3D_PALETTES = {
  forest: {
    day: {
      bg: 0x0b1915,
      fog: 0x0e201b,
      fogDensity: 0.028,
      keyColor: 0xfff0c8,
      keyIntensity: 2.35,
      hemiSky: 0x9bd7b6,
      hemiGround: 0x263928,
      hemiIntensity: 1.05,
      rimColor: 0x8ad8b4,
      rimIntensity: 0.85,
      lanternIntensity: 1.35,
      mossTint: 0xffffff,
      fernBase: 0x457a49,
      fernTip: 0x8bb664,
      rockTint: 0x5c6960,
      glassTint: 0xd6f4e4,
      rayColor: 0xf4ecbe,
      rayOpacity: 0.14,
      fireflyColor: 0xffe696
    },
    night: {
      bg: 0x050c14,
      fog: 0x081322,
      fogDensity: 0.036,
      keyColor: 0x9ac4f8,
      keyIntensity: 1.15,
      hemiSky: 0x42689c,
      hemiGround: 0x101c22,
      hemiIntensity: 0.68,
      rimColor: 0x6ca8e8,
      rimIntensity: 0.95,
      lanternIntensity: 3.8,
      mossTint: 0x7b98aa,
      fernBase: 0x26484b,
      fernTip: 0x4b787c,
      rockTint: 0x3b4d5d,
      glassTint: 0xbad8f8,
      rayColor: 0xa4d0ff,
      rayOpacity: 0.11,
      fireflyColor: 0xd4ff9c
    }
  },
  amber: {
    day: {
      bg: 0x18110a,
      fog: 0x24190f,
      fogDensity: 0.027,
      keyColor: 0xffd594,
      keyIntensity: 2.55,
      hemiSky: 0xe6b97a,
      hemiGround: 0x472d1a,
      hemiIntensity: 1.0,
      rimColor: 0xffb86a,
      rimIntensity: 0.92,
      lanternIntensity: 1.5,
      mossTint: 0xd9b37c,
      fernBase: 0x866739,
      fernTip: 0xc99a4d,
      rockTint: 0x7a6552,
      glassTint: 0xffe8c2,
      rayColor: 0xffd896,
      rayOpacity: 0.16,
      fireflyColor: 0xffd478
    },
    night: {
      bg: 0x100a10,
      fog: 0x191119,
      fogDensity: 0.035,
      keyColor: 0xd8a89a,
      keyIntensity: 1.05,
      hemiSky: 0x664c66,
      hemiGround: 0x211417,
      hemiIntensity: 0.62,
      rimColor: 0xd69674,
      rimIntensity: 0.85,
      lanternIntensity: 4.1,
      mossTint: 0x947968,
      fernBase: 0x4b3b34,
      fernTip: 0x82634e,
      rockTint: 0x4f4346,
      glassTint: 0xebd0c8,
      rayColor: 0xdfbaa2,
      rayOpacity: 0.10,
      fireflyColor: 0xffc670
    }
  },
  moon: {
    day: {
      bg: 0x09101f,
      fog: 0x0f1a33,
      fogDensity: 0.030,
      keyColor: 0xc8deff,
      keyIntensity: 1.85,
      hemiSky: 0x86a8e8,
      hemiGround: 0x1c2842,
      hemiIntensity: 0.92,
      rimColor: 0x9ec4ff,
      rimIntensity: 1.05,
      lanternIntensity: 2.1,
      mossTint: 0x88a2c8,
      fernBase: 0x314e74,
      fernTip: 0x6689b8,
      rockTint: 0x4e5f7c,
      glassTint: 0xc8e0ff,
      rayColor: 0xc4deff,
      rayOpacity: 0.14,
      fireflyColor: 0xbce0ff
    },
    night: {
      bg: 0x040712,
      fog: 0x070e24,
      fogDensity: 0.037,
      keyColor: 0xa2c8ff,
      keyIntensity: 1.25,
      hemiSky: 0x4c6cb2,
      hemiGround: 0x0d152a,
      hemiIntensity: 0.65,
      rimColor: 0x82b4ff,
      rimIntensity: 1.15,
      lanternIntensity: 4.3,
      mossTint: 0x6781aa,
      fernBase: 0x1e3558,
      fernTip: 0x4a70a6,
      rockTint: 0x354463,
      glassTint: 0xb6d6ff,
      rayColor: 0x9ec6ff,
      rayOpacity: 0.13,
      fireflyColor: 0xcce8ff
    }
  }
};

export function getBiome3DPalette(biome = 'forest', lighting = 'day') {
  const family = BIOME_3D_PALETTES[biome] || BIOME_3D_PALETTES.forest;
  return lighting === 'night' ? family.night : family.day;
}
