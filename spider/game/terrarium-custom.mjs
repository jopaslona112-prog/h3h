import {WORLD, simToWorld3D, worldToSim2D} from './terrarium3d-math.mjs';

const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

export const SHELTER_STYLES = [
  {id: 'cave', name: 'Пещерка', detail: 'Каменный грот со мхом'},
  {id: 'roots', name: 'Корни', detail: 'Нора под корнями дерева'},
  {id: 'burrow', name: 'Ямка', detail: 'Земляная норка в холме'}
];

export const SUBSTRATE_STYLES = [
  {id: 'moss', name: 'Мох', detail: 'Бархатный зелёный мох'},
  {id: 'bark', name: 'Кора', detail: 'Лесная кора и хвоя'},
  {id: 'pebble', name: 'Галька', detail: 'Речная галька и грунт'}
];

export const SPIDER_MORPHS = [
  {id: 'classic', name: 'Природный', swatch: '#c8602c', detail: 'Естественный дикий окрас'},
  {id: 'amber', name: 'Янтарный', swatch: '#e6a23c', detail: 'Тёплый медово-медный отлив'},
  {id: 'royal', name: 'Королевский', swatch: '#2da68a', detail: 'Бархатный изумрудно-золотой окрас'},
  {id: 'frost', name: 'Лунный опал', swatch: '#8cb4d8', detail: 'Серебристо-голубое сияние'}
];

export const FRAME_STYLES = [
  {id: 'walnut', name: 'Орех', hex: 0x1a261e, detail: 'Тёмное лесное дерево'},
  {id: 'brass', name: 'Латунь', hex: 0x6f5a34, detail: 'Тёплая винтажная латунь'},
  {id: 'slate', name: 'Графит', hex: 0x1f252b, detail: 'Матовый тёмный металл'},
  {id: 'oak', name: 'Дуб', hex: 0x4b3826, detail: 'Натуральный тёплый дуб'}
];

export const DECOR_PROPS = [
  {id: 'waterdish', name: 'Поилка', detail: 'Каменная чаша с водой'},
  {id: 'mushrooms', name: 'Грибы', detail: 'Лесные грибочки'},
  {id: 'driftwood', name: 'Коряга', detail: 'Изогнутая ветвь'},
  {id: 'ferns', name: 'Папоротник', detail: 'Пышные листья'},
  {id: 'fireflies', name: 'Светлячки', detail: 'Мягкие огоньки'},
  {id: 'crystals', name: 'Кристаллы', detail: 'Кварцевая друза'},
  {id: 'cairn', name: 'Камни', detail: 'Пирамидка из гальки'},
  {id: 'succulents', name: 'Суккуленты', detail: 'Каменные розетки'},
  {id: 'lantern', name: 'Фонарик', detail: 'Миниатюрный лесной фонарь'},
  {id: 'shell', name: 'Ракушка', detail: 'Спиральная лесная раковина'}
];

export const DEFAULT_DECOR = {
  shelter: 'cave',
  substrate: 'moss',
  morph: 'classic',
  frame: 'walnut',
  props: {
    waterdish: true,
    mushrooms: true,
    driftwood: true,
    ferns: true,
    fireflies: true,
    crystals: false,
    cairn: false,
    succulents: false,
    lantern: false,
    shell: false
  }
};

export const SHELTER_POS = {x: -4.25, z: 0.35};
export const SHELTER_DOORWAY = {x: -3.15, z: 0.72};
export const FUNNEL_PIT_POS = {x: -2.38, z: 1.05};
export const WATER_DISH_POS = {x: 2.38, z: 1.48};
export const BASK_SPOT_POS = {x: 0.85, z: 0.12};

const VALID_SHELTERS = new Set(SHELTER_STYLES.map((s) => s.id));
const VALID_SUBSTRATES = new Set(SUBSTRATE_STYLES.map((s) => s.id));
const VALID_MORPHS = new Set(SPIDER_MORPHS.map((m) => m.id));
const VALID_FRAMES = new Set(FRAME_STYLES.map((f) => f.id));
const VALID_PROPS = DECOR_PROPS.map((p) => p.id);

export function normalizeDecor(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const shelter = VALID_SHELTERS.has(src.shelter) ? src.shelter : DEFAULT_DECOR.shelter;
  const substrate = VALID_SUBSTRATES.has(src.substrate) ? src.substrate : DEFAULT_DECOR.substrate;
  const morph = VALID_MORPHS.has(src.morph) ? src.morph : DEFAULT_DECOR.morph;
  const frame = VALID_FRAMES.has(src.frame) ? src.frame : DEFAULT_DECOR.frame;
  const srcProps = src.props && typeof src.props === 'object' ? src.props : {};
  const props = {};
  for (const id of VALID_PROPS) {
    props[id] = typeof srcProps[id] === 'boolean' ? srcProps[id] : DEFAULT_DECOR.props[id];
  }
  return {shelter, substrate, morph, frame, props};
}

export function normalizePetDecor(pet) {
  if (!pet || typeof pet !== 'object') return normalizeDecor(null);
  pet.decor = normalizeDecor(pet.decor);
  return pet.decor;
}

export function applyDecorPatch(currentDecor, patch) {
  const next = normalizeDecor(currentDecor);
  if (!patch || typeof patch !== 'object') return next;
  if (patch.shelter && VALID_SHELTERS.has(patch.shelter)) {
    next.shelter = patch.shelter;
  }
  if (patch.substrate && VALID_SUBSTRATES.has(patch.substrate)) {
    next.substrate = patch.substrate;
  }
  if (patch.morph && VALID_MORPHS.has(patch.morph)) {
    next.morph = patch.morph;
  }
  if (patch.frame && VALID_FRAMES.has(patch.frame)) {
    next.frame = patch.frame;
  }
  if (typeof patch.prop === 'string' && VALID_PROPS.includes(patch.prop)) {
    next.props[patch.prop] = typeof patch.enabled === 'boolean' ? patch.enabled : !next.props[patch.prop];
  }
  if (patch.props && typeof patch.props === 'object') {
    for (const id of VALID_PROPS) {
      if (typeof patch.props[id] === 'boolean') {
        next.props[id] = patch.props[id];
      }
    }
  }
  return next;
}

export function getFrameStyle3D(frameId) {
  const found = FRAME_STYLES.find((f) => f.id === frameId) || FRAME_STYLES[0];
  if (found.id === 'brass') return {color: found.hex, roughness: 0.34, metalness: 0.72};
  if (found.id === 'slate') return {color: found.hex, roughness: 0.48, metalness: 0.45};
  if (found.id === 'oak') return {color: found.hex, roughness: 0.68, metalness: 0.08};
  return {color: found.hex, roughness: 0.52, metalness: 0.22};
}

export function getSubstrate3DStyle(substrate, biome, lighting) {
  const night = lighting === 'night';
  if (substrate === 'bark') {
    const tint = biome === 'moon' ? (night ? 0x5c6878 : 0x768290) : (night ? 0x6c5848 : 0x9b7a58);
    return {terrainTint: tint, roughness: 0.94, showBarkChips: true, showExtraPebbles: false};
  }
  if (substrate === 'pebble') {
    const tint = biome === 'amber' ? (night ? 0x706c64 : 0xa89b86) : (night ? 0x5f747a : 0x8ea29d);
    return {terrainTint: tint, roughness: 0.84, showBarkChips: false, showExtraPebbles: true};
  }
  const tint =
    biome === 'amber'
      ? (night ? 0x7e6d56 : 0xb89c68)
      : biome === 'moon'
        ? (night ? 0x4b6a88 : 0x6280a6)
        : (night ? 0x587f68 : 0x8ab37a);
  return {terrainTint: tint, roughness: 0.92, showBarkChips: false, showExtraPebbles: false};
}

/**
 * Exact 2D XZ circular colliders for every solid 3D prop inside the glass vivarium.
 * Spiders and IK footholds are pushed strictly outside these circles so legs and bodies
 * never clip through cave walls, boulders, driftwood trunks, water dish, or decor props.
 */
export function getTerrariumObstacles(decorInput) {
  const decor = normalizeDecor(decorInput);
  const obstacles = [
    // Perimeter mossy boulders
    {id: 'rock-bl', x: -5.8, z: -2.85, r: 1.38, kind: 'rock'},
    {id: 'rock-l', x: -6.15, z: -0.35, r: 1.05, kind: 'rock'},
    {id: 'rock-br', x: 5.75, z: -2.75, r: 1.48, kind: 'rock'},
    {id: 'rock-fr', x: 5.85, z: 1.85, r: 0.92, kind: 'rock'},
    {id: 'rock-b1', x: 0.55, z: -3.4, r: 1.15, kind: 'rock'},
    {id: 'rock-b2', x: -1.85, z: -3.25, r: 1.02, kind: 'rock'},

    // Shelter solid back/side shell
    {id: 'shelter-core', x: SHELTER_POS.x - 0.18, z: SHELTER_POS.z - 0.18, r: 1.18, kind: 'shelter-wall'},
    {id: 'shelter-north', x: SHELTER_POS.x + 0.25, z: SHELTER_POS.z - 0.95, r: 0.78, kind: 'shelter-wall'},
    {id: 'shelter-south', x: SHELTER_POS.x - 0.65, z: SHELTER_POS.z + 0.72, r: 0.68, kind: 'shelter-wall'},
    {id: 'shelter-mouth', x: SHELTER_POS.x + 0.42, z: SHELTER_POS.z + 0.22, r: 0.78, kind: 'shelter-mouth'}
  ];

  if (decor.props.driftwood) {
    obstacles.push(
      {id: 'drift-left', x: -3.55, z: -1.62, r: 0.72, kind: 'driftwood'},
      {id: 'drift-right', x: 4.78, z: -1.18, r: 0.78, kind: 'driftwood'}
    );
  }
  if (decor.props.waterdish) {
    obstacles.push({id: 'decor-waterdish', x: WATER_DISH_POS.x, z: WATER_DISH_POS.z, r: 0.66, kind: 'prop'});
  }
  if (decor.props.crystals) {
    obstacles.push({id: 'decor-crystals', x: 3.28, z: -2.02, r: 0.78, kind: 'prop'});
  }
  if (decor.props.cairn) {
    obstacles.push({id: 'decor-cairn', x: 1.55, z: -1.52, r: 0.74, kind: 'prop'});
  }
  if (decor.props.mushrooms) {
    obstacles.push(
      {id: 'decor-mush-l', x: -0.95, z: -1.88, r: 0.54, kind: 'prop'},
      {id: 'decor-mush-r', x: 4.55, z: 1.25, r: 0.56, kind: 'prop'}
    );
  }
  if (decor.props.succulents) {
    obstacles.push({id: 'decor-succulents', x: -2.08, z: -1.96, r: 0.58, kind: 'prop'});
  }
  if (decor.props.lantern) {
    obstacles.push({id: 'decor-lantern', x: -3.32, z: 1.88, r: 0.46, kind: 'prop'});
  }
  if (decor.props.shell) {
    obstacles.push({id: 'decor-shell', x: 0.22, z: 1.72, r: 0.48, kind: 'prop'});
  }

  return obstacles;
}

export function resolveSpiderWorldPosition(x, z, spiderRadius, obstacles, opts = {}) {
  const allowShelterEntry = !!opts.allowShelterEntry;
  const r = clamp(Number.isFinite(spiderRadius) ? spiderRadius : 0.62, 0.25, 1.35);

  const minX = -WORLD.halfW + r + 0.55;
  const maxX = WORLD.halfW - r - 0.55;
  const minZ = WORLD.floorMinZ + Math.min(0.45, r * 0.45);
  const maxZ = WORLD.floorMaxZ - Math.min(0.42, r * 0.42);

  let px = clamp(Number.isFinite(x) ? x : 0, minX, maxX);
  let pz = clamp(Number.isFinite(z) ? z : 0.4, minZ, maxZ);

  const list = Array.isArray(obstacles) ? obstacles : [];

  for (let pass = 0; pass < 4; pass++) {
    for (let i = 0; i < list.length; i++) {
      const obs = list[i];
      if (allowShelterEntry && obs.kind === 'shelter-mouth') continue;
      if (allowShelterEntry && obs.kind === 'shelter-wall') {
        const shrinkR = obs.r * 0.62;
        const dx = px - obs.x;
        const dz = pz - obs.z;
        const minDist = shrinkR + r * 0.45;
        const dSq = dx * dx + dz * dz;
        if (dSq < minDist * minDist) {
          const d = Math.sqrt(dSq);
          const nx = d > 1e-4 ? dx / d : 0.85;
          const nz = d > 1e-4 ? dz / d : 0.52;
          px = obs.x + nx * minDist;
          pz = obs.z + nz * minDist;
        }
        continue;
      }

      const dx = px - obs.x;
      const dz = pz - obs.z;
      const minDist = obs.r + r;
      const dSq = dx * dx + dz * dz;
      if (dSq < minDist * minDist) {
        const d = Math.sqrt(dSq);
        let nx = d > 1e-4 ? dx / d : 0.85;
        let nz = d > 1e-4 ? dz / d : 0.52;
        if (d <= 1e-4) {
          const toCenterX = 0.4 - obs.x;
          const toCenterZ = 0.45 - obs.z;
          const cl = Math.hypot(toCenterX, toCenterZ) || 1;
          nx = toCenterX / cl;
          nz = toCenterZ / cl;
        }
        px = obs.x + nx * minDist;
        pz = obs.z + nz * minDist;
      }
    }
    px = clamp(px, minX, maxX);
    pz = clamp(pz, minZ, maxZ);
  }

  return {x: px, z: pz};
}

export function clampFootWorldPosition(fx, fy, fz, obstacles, surfaceHeightFn, opts = {}) {
  const allowShelterEntry = !!opts.allowShelterEntry;
  const footMargin = 0.24;
  const minX = -WORLD.halfW + footMargin;
  const maxX = WORLD.halfW - footMargin;
  const minZ = -WORLD.halfD + footMargin;
  const maxZ = WORLD.halfD - footMargin;

  let x = clamp(Number.isFinite(fx) ? fx : 0, minX, maxX);
  let z = clamp(Number.isFinite(fz) ? fz : 0, minZ, maxZ);

  const list = Array.isArray(obstacles) ? obstacles : [];
  for (let i = 0; i < list.length; i++) {
    const obs = list[i];
    if (allowShelterEntry && (obs.kind === 'shelter-mouth' || obs.kind === 'shelter-wall')) continue;
    const dx = x - obs.x;
    const dz = z - obs.z;
    const minDist = obs.r + 0.08;
    const dSq = dx * dx + dz * dz;
    if (dSq < minDist * minDist) {
      const d = Math.sqrt(dSq);
      const nx = d > 1e-4 ? dx / d : 0.85;
      const nz = d > 1e-4 ? dz / d : 0.52;
      x = clamp(obs.x + nx * minDist, minX, maxX);
      z = clamp(obs.z + nz * minDist, minZ, maxZ);
    }
  }

  const floorY = typeof surfaceHeightFn === 'function' ? surfaceHeightFn(x, z) : 0.16;
  const y = Math.max(Number.isFinite(fy) ? fy : floorY, floorY + 0.012);
  return {x, y, z};
}

export function clampSimPointSafe(simX, simY, species, decorInput, opts = {}) {
  if (species === 'weaver' && simY < 485) {
    return {x: clamp(simX, 550, 960), y: clamp(simY, 165, 480)};
  }
  const w = simToWorld3D(simX, simY, 0, species);
  const obstacles = getTerrariumObstacles(decorInput);
  const radius = Number.isFinite(opts.radius) ? opts.radius : 0.68;
  const resolved = resolveSpiderWorldPosition(w.x, w.z, radius, obstacles, {
    allowShelterEntry: !!opts.allowShelterEntry
  });
  const back = worldToSim2D(resolved.x, w.y, resolved.z, species);
  return {
    x: clamp(back.x, opts.allowShelterEntry ? 198 : 275, 960),
    y: clamp(back.y, 494, 566)
  };
}

// ── Excavated Soil Clod Particles (Funnel Spider Digging) ──
export const DIG_DIRT_COUNT = 36;

export function createDigDirtSystem(count = DIG_DIRT_COUNT) {
  const particles = [];
  for (let i = 0; i < count; i++) {
    particles.push({
      active: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0,
      age: 0, life: 1, scale: 0.04, rot: 0, rotSpeed: 0, shade: 0.5
    });
  }
  return {particles, cursor: 0, activeCount: 0, seed: 19};
}

function nextRand(sys) {
  sys.seed = (sys.seed * 1664525 + 1013904223) >>> 0;
  return sys.seed / 4294967296;
}

export function spawnDigDirtBurst(sys, origin, yaw = 0, burstCount = 8) {
  if (!sys || !Array.isArray(sys.particles) || !origin) return 0;
  const count = Math.min(sys.particles.length, Math.max(1, Math.round(burstCount)));
  const backX = -Math.cos(yaw);
  const backZ = Math.sin(yaw);
  const sideX = Math.sin(yaw);
  const sideZ = Math.cos(yaw);

  let spawned = 0;
  for (let i = 0; i < count; i++) {
    const pt = sys.particles[sys.cursor % sys.particles.length];
    sys.cursor = (sys.cursor + 1) % sys.particles.length;
    const r1 = nextRand(sys), r2 = nextRand(sys), r3 = nextRand(sys);
    const spread = (r1 - 0.5) * 1.15;
    const speed = 0.85 + r2 * 1.35;

    pt.active = true;
    pt.x = origin.x + (r2 - 0.5) * 0.28;
    pt.y = origin.y + 0.08 + r3 * 0.12;
    pt.z = origin.z + (r1 - 0.5) * 0.26;
    pt.vx = (backX * 0.85 + sideX * spread) * speed;
    pt.vy = 1.25 + r3 * 1.35;
    pt.vz = (backZ * 0.85 + sideZ * spread) * speed;
    pt.age = 0;
    pt.life = 0.55 + r2 * 0.55;
    pt.scale = 0.026 + r3 * 0.036;
    pt.rot = r1 * Math.PI * 2;
    pt.rotSpeed = (r2 - 0.5) * 8.5;
    pt.shade = 0.45 + r3 * 0.55;
    spawned++;
  }
  return spawned;
}

export function stepDigDirt(sys, dtSec, surfaceHeightFn, reduced = false) {
  if (!sys || !Array.isArray(sys.particles)) return 0;
  const dt = clamp(Number.isFinite(dtSec) ? dtSec : 0.016, 0, 0.12);
  let active = 0;
  for (let i = 0; i < sys.particles.length; i++) {
    const pt = sys.particles[i];
    if (!pt.active) continue;
    pt.age += dt * (reduced ? 1.8 : 1);
    if (pt.age >= pt.life) { pt.active = false; continue; }
    pt.vy -= 5.8 * dt;
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.z += pt.vz * dt;
    pt.vx *= Math.max(0.4, 1 - 1.5 * dt);
    pt.vz *= Math.max(0.4, 1 - 1.5 * dt);
    pt.rot += pt.rotSpeed * dt;

    const floorY = typeof surfaceHeightFn === 'function' ? surfaceHeightFn(pt.x, pt.z) : 0.15;
    if (pt.y < floorY + 0.02) {
      pt.y = floorY + 0.02;
      pt.vy = Math.abs(pt.vy) * 0.18;
      pt.vx *= 0.45;
      pt.vz *= 0.45;
    }
    active++;
  }
  sys.activeCount = active;
  return active;
}

// ── Mist Water-Spray Droplet Particles (Tamagotchi Hydration Action) ──
export const MIST_DROP_COUNT = 54;

export function createMistSystem(count = MIST_DROP_COUNT) {
  const particles = [];
  for (let i = 0; i < count; i++) {
    particles.push({
      active: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0,
      age: 0, life: 1, scale: 0.04
    });
  }
  return {particles, cursor: 0, activeCount: 0, seed: 91};
}

export function spawnMistShower(sys, count = 42) {
  if (!sys || !Array.isArray(sys.particles)) return 0;
  const n = Math.min(sys.particles.length, Math.max(1, Math.round(count)));
  let spawned = 0;
  for (let i = 0; i < n; i++) {
    const pt = sys.particles[sys.cursor % sys.particles.length];
    sys.cursor = (sys.cursor + 1) % sys.particles.length;
    const r1 = nextRand(sys), r2 = nextRand(sys), r3 = nextRand(sys);
    pt.active = true;
    pt.x = (r1 - 0.5) * 11.2;
    pt.y = 3.8 + r2 * 2.4;
    pt.z = (r3 - 0.5) * 5.6;
    pt.vx = (r2 - 0.5) * 0.45;
    pt.vy = -(1.45 + r3 * 1.15);
    pt.vz = (r1 - 0.5) * 0.35;
    pt.age = 0;
    pt.life = 1.15 + r2 * 0.95;
    pt.scale = 0.017 + r3 * 0.019;
    spawned++;
  }
  return spawned;
}

export function stepMist(sys, dtSec, surfaceHeightFn, reduced = false) {
  if (!sys || !Array.isArray(sys.particles)) return 0;
  const dt = clamp(Number.isFinite(dtSec) ? dtSec : 0.016, 0, 0.12);
  let active = 0;
  for (let i = 0; i < sys.particles.length; i++) {
    const pt = sys.particles[i];
    if (!pt.active) continue;
    pt.age += dt * (reduced ? 1.8 : 1);
    if (pt.age >= pt.life) { pt.active = false; continue; }
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.z += pt.vz * dt;
    const floorY = typeof surfaceHeightFn === 'function' ? surfaceHeightFn(pt.x, pt.z) : 0.16;
    if (pt.y <= floorY + 0.03) {
      pt.active = false;
      continue;
    }
    active++;
  }
  sys.activeCount = active;
  return active;
}
