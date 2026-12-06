const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

export const INTERACTIVE_PLANT_SPECS = [
  {
    id: 'mimosa-left',
    name: 'Мимоза стыдливая',
    kind: 'mimosa',
    x: -1.65,
    z: 2.15,
    scale: 1.28,
    radius: 0.74,
    holdSec: 5.5,
    palettes: [
      {name: 'Нежно-зелёный', leafHex: 0x4ea04a, accentHex: 0xeb8cb0, emissiveHex: 0x265e26},
      {name: 'Стыдливый румянец', leafHex: 0x6c9248, accentHex: 0xf4a0c0, emissiveHex: 0x3b662b}
    ]
  },
  {
    id: 'mimosa-right',
    name: 'Папоротник-недотрога',
    kind: 'mimosa',
    x: 3.72,
    z: 0.25,
    scale: 1.18,
    radius: 0.72,
    holdSec: 5.2,
    palettes: [
      {name: 'Лесная хвоя', leafHex: 0x448e50, accentHex: 0xd6e292, emissiveHex: 0x20542c},
      {name: 'Свёрнутый лист', leafHex: 0x5c8452, accentHex: 0xeaf2a8, emissiveHex: 0x325e36}
    ]
  },
  {
    id: 'glowbloom-mid',
    name: 'Лунный колокольчик',
    kind: 'chroma',
    x: 2.28,
    z: -0.92,
    scale: 1.06,
    radius: 0.72,
    holdSec: 0,
    palettes: [
      {name: 'Изумрудная роса', leafHex: 0x5ae2a8, accentHex: 0xd8fff0, emissiveHex: 0x2ec987},
      {name: 'Янтарное золото', leafHex: 0xf5bd4a, accentHex: 0xfff3c4, emissiveHex: 0xe69620},
      {name: 'Лунная орхидея', leafHex: 0xc280ff, accentHex: 0xf2dcff, emissiveHex: 0x9b4de6},
      {name: 'Бирюзовый свет', leafHex: 0x4cdaf5, accentHex: 0xd6f9ff, emissiveHex: 0x1fb2d8}
    ]
  },
  {
    id: 'chroma-clover',
    name: 'Хамелеон-кислица',
    kind: 'hybrid',
    x: -0.35,
    z: -0.88,
    scale: 1.02,
    radius: 0.68,
    holdSec: 3.6,
    palettes: [
      {name: 'Лесной изумруд', leafHex: 0x48a868, accentHex: 0xa6e8b8, emissiveHex: 0x246b3e},
      {name: 'Рубиновая кислица', leafHex: 0xc44b6c, accentHex: 0xffa6bd, emissiveHex: 0x942444},
      {name: 'Бирюзовый бархат', leafHex: 0x389ea8, accentHex: 0x9ef0f5, emissiveHex: 0x1e6f7a},
      {name: 'Медный закат', leafHex: 0xd48244, accentHex: 0xffd2a6, emissiveHex: 0x9e5420}
    ]
  }
];

const SPEC_BY_ID = new Map(INTERACTIVE_PLANT_SPECS.map((s) => [s.id, s]));

export function getInteractivePlantSpec(plantId) {
  return SPEC_BY_ID.get(plantId) || null;
}

export function createInteractivePlantsState() {
  const plants = {};
  for (const spec of INTERACTIVE_PLANT_SPECS) {
    plants[spec.id] = {
      id: spec.id,
      kind: spec.kind,
      fold: 0,
      foldTarget: 0,
      foldHold: 0,
      colorIdx: 0,
      prevColorIdx: 0,
      colorBlend: 1,
      glowPulse: 0,
      springPos: 0,
      springVel: 0,
      hover: 0,
      touchCount: 0
    };
  }
  return {
    plants,
    hoveredId: null,
    lastTouchedId: null,
    totalTouches: 0
  };
}

/**
 * Triggers interactive click/touch response on a specific terrarium plant:
 * - 'mimosa': snaps paired leaflets closed & droops stems, reopening slowly after holdSec
 * - 'chroma': cycles luminous petal palette, fires radiant glow pulse & bloom spring bounce
 * - 'hybrid': both folds leaflets briefly AND transitions into the next jewel-tone color
 */
export function triggerPlantTouch(state, plantId) {
  if (!state?.plants || !state.plants[plantId]) return null;
  const p = state.plants[plantId];
  const spec = SPEC_BY_ID.get(plantId);
  if (!spec) return null;

  p.touchCount += 1;
  state.totalTouches += 1;
  state.lastTouchedId = plantId;

  let actionText = '';

  if (spec.kind === 'mimosa') {
    const alreadyFolded = p.foldTarget > 0.5 && p.fold > 0.65;
    if (alreadyFolded) {
      // Second tap while folded gently unfolds it right away so player can play with open/close!
      p.foldTarget = 0;
      p.foldHold = 0;
      p.springVel += 4.2;
      actionText = `${spec.name} расправляет листочки`;
    } else {
      p.foldTarget = 1;
      p.foldHold = spec.holdSec;
      p.springVel -= 6.4;
      p.glowPulse = Math.max(p.glowPulse, 0.45);
      actionText = `${spec.name} свернула листочки от прикосновения`;
    }
  } else if (spec.kind === 'chroma') {
    p.prevColorIdx = p.colorIdx;
    p.colorIdx = (p.colorIdx + 1) % spec.palettes.length;
    p.colorBlend = 0.35;
    p.glowPulse = 1.0;
    p.springVel += 7.2;
    const pal = spec.palettes[p.colorIdx];
    actionText = `${spec.name} сменил оттенок: ${pal.name.toLowerCase()}`;
  } else {
    // 'hybrid': folds briefly AND shifts foliage color
    p.prevColorIdx = p.colorIdx;
    p.colorIdx = (p.colorIdx + 1) % spec.palettes.length;
    p.colorBlend = 0.35;
    p.foldTarget = 1;
    p.foldHold = spec.holdSec;
    p.glowPulse = 0.85;
    p.springVel -= 5.4;
    const pal = spec.palettes[p.colorIdx];
    actionText = `${spec.name} сложила листья и сменила цвет: ${pal.name.toLowerCase()}`;
  }

  const pal = spec.palettes[p.colorIdx];
  return {
    plantId: spec.id,
    name: spec.name,
    kind: spec.kind,
    x: spec.x,
    z: spec.z,
    folded: p.foldTarget > 0.5,
    colorIdx: p.colorIdx,
    colorName: pal.name,
    leafHex: pal.leafHex,
    emissiveHex: pal.emissiveHex,
    actionText
  };
}

export function setPlantHover(state, plantId) {
  if (!state) return false;
  const next = plantId && state.plants?.[plantId] ? plantId : null;
  if (state.hoveredId === next) return false;
  state.hoveredId = next;
  return true;
}

/**
 * Steps all interactive plants with frame-rate-independent exponential damping & spring physics.
 */
export function stepInteractivePlants(state, dtSec, reduced = false) {
  if (!state?.plants) return state;
  const dt = clamp(Number.isFinite(dtSec) ? dtSec : 0.016, 0.001, 0.085);

  for (const spec of INTERACTIVE_PLANT_SPECS) {
    const p = state.plants[spec.id];
    if (!p) continue;

    // 1. Fold hold timer -> gradually unfurl back open after shy pause
    if (p.foldTarget > 0.5 && p.foldHold > 0) {
      p.foldHold = Math.max(0, p.foldHold - dt);
      if (p.foldHold <= 0) {
        p.foldTarget = 0;
      }
    }

    // 2. Fold animation (fast thigmonastic snap shut, gentle organic unfurl back open)
    if (reduced) {
      p.fold = p.foldTarget;
      p.colorBlend = 1;
      p.glowPulse = Math.max(0, p.glowPulse - dt * 1.4);
      p.springPos = 0;
      p.springVel = 0;
    } else {
      const foldLambda = p.foldTarget > p.fold ? 9.5 : 2.1;
      const foldDamp = 1 - Math.exp(-foldLambda * dt);
      p.fold += (p.foldTarget - p.fold) * foldDamp;
      if (Math.abs(p.fold - p.foldTarget) < 0.002) p.fold = p.foldTarget;

      // 3. Smooth color crossfade
      if (p.colorBlend < 1) {
        p.colorBlend = clamp(p.colorBlend + dt * 2.6, 0, 1);
      }

      // 4. Emissive glow decay
      if (p.glowPulse > 0) {
        p.glowPulse *= Math.exp(-1.55 * dt);
        if (p.glowPulse < 0.005) p.glowPulse = 0;
      }

      // 5. Damped tactile spring bounce on stems/petals
      const stiffness = 68;
      const damping = 7.6;
      const accel = -stiffness * p.springPos - damping * p.springVel;
      p.springVel += accel * dt;
      p.springPos = clamp(p.springPos + p.springVel * dt, -0.45, 0.45);
      if (Math.abs(p.springPos) < 0.0005 && Math.abs(p.springVel) < 0.002) {
        p.springPos = 0;
        p.springVel = 0;
      }
    }

    // 6. Smooth hover elevation / sheen
    const hoverTarget = state.hoveredId === spec.id ? 1 : 0;
    const hoverDamp = reduced ? 1 : 1 - Math.exp(-11 * dt);
    p.hover += (hoverTarget - p.hover) * hoverDamp;
  }

  return state;
}

export function getInteractivePlantsSummary(state) {
  let foldedCount = 0;
  const colorIndices = [];
  for (const spec of INTERACTIVE_PLANT_SPECS) {
    const p = state?.plants?.[spec.id];
    if (!p) continue;
    if (p.fold > 0.35 || p.foldTarget > 0.5) foldedCount += 1;
    colorIndices.push(p.colorIdx);
  }
  return {
    totalTouches: state?.totalTouches || 0,
    foldedCount,
    hoveredId: state?.hoveredId || '',
    lastTouchedId: state?.lastTouchedId || '',
    colorIndices
  };
}
