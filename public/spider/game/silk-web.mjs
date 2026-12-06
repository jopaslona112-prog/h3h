import {clamp} from './catalog.mjs';

export const CORNER_IDS = ['tl', 'tr', 'bl', 'br'];
export const MAX_TRAIL_POINTS = 56;
export const MAX_TRAIL_SEGMENTS = 120;
export const MAX_CORNER_SEGMENTS = 420;
const SILK_BOUNDS = {halfW: 7.2, halfD: 4.2, height: 6.8};

const DEFAULT_CORNERS = {
  tl: 0.10,
  tr: 0.14,
  bl: 0.16,
  br: 0.14
};

function makeRand(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * Four interior 3D corners of the glass vivarium case (bounds: X in [-7.2, 7.2], Y in [0, 6.8], Z in [-4.2, 4.2]).
 * Each corner defines an apex tucked cleanly against the glass mullions/walls and three orthogonal edge vectors
 * spanning inward along wall-X, wall-Z, and ceiling/floor-Y so procedural corner webs frame the enclosure naturally.
 */
export const CORNER_DEFS = {
  tl: {
    id: 'tl',
    label: 'Верхний левый угол',
    seed: 1091,
    apex: [-SILK_BOUNDS.halfW + 0.12, SILK_BOUNDS.height - 0.10, -SILK_BOUNDS.halfD + 0.12],
    axisA: [1, 0, 0],     // along rear glass top edge (+X)
    axisB: [0, 0, 1],     // along left glass top edge (+Z)
    axisC: [0, -1, 0],    // down the left-rear corner mullion (-Y)
    spanA: 3.15,
    spanB: 2.65,
    spanC: 2.55,
    sag: -0.22,
    inwardPull: 0.28,
    biasX: -4.8,
    biasY: 4.5,
    biasZ: -2.2
  },
  tr: {
    id: 'tr',
    label: 'Верхний правый угол',
    seed: 2083,
    apex: [SILK_BOUNDS.halfW - 0.12, SILK_BOUNDS.height - 0.10, -SILK_BOUNDS.halfD + 0.12],
    axisA: [-1, 0, 0],    // along rear glass top edge (-X)
    axisB: [0, 0, 1],     // along right glass top edge (+Z)
    axisC: [0, -1, 0],    // down the right-rear corner mullion (-Y)
    spanA: 3.35,
    spanB: 2.75,
    spanC: 2.70,
    sag: -0.24,
    inwardPull: 0.28,
    biasX: 4.8,
    biasY: 4.5,
    biasZ: -2.2
  },
  bl: {
    id: 'bl',
    label: 'Нижний левый угол',
    seed: 3119,
    apex: [-SILK_BOUNDS.halfW + 0.14, 0.96, -SILK_BOUNDS.halfD + 0.14],
    axisA: [1, -0.05, 0], // along mossy left-rear embankment (+X)
    axisB: [0, -0.08, 1], // forward along left glass toward spider cottage (+Z)
    axisC: [0, 1, 0],     // low up the left-rear corner post (+Y)
    spanA: 2.65,
    spanB: 2.75,
    spanC: 1.55,
    sag: -0.14,
    inwardPull: 0.32,
    biasX: -4.6,
    biasY: 1.0,
    biasZ: -1.4
  },
  br: {
    id: 'br',
    label: 'Нижний правый угол',
    seed: 4217,
    apex: [SILK_BOUNDS.halfW - 0.14, 0.98, -SILK_BOUNDS.halfD + 0.14],
    axisA: [-1, -0.05, 0], // along right-rear mossy rocks (-X)
    axisB: [0, -0.07, 1],  // forward along right glass toward branch base (+Z)
    axisC: [0, 1, 0],      // low up the right-rear post (+Y)
    spanA: 2.85,
    spanB: 2.95,
    spanC: 1.72,
    sag: -0.15,
    inwardPull: 0.32,
    biasX: 4.6,
    biasY: 1.0,
    biasZ: -1.4
  }
};

export function normalizeSilkData(pet) {
  const raw = pet?.silkCorners && typeof pet.silkCorners === 'object' ? pet.silkCorners : null;
  const corners = {};
  for (const id of CORNER_IDS) {
    const v = raw ? Number(raw[id]) : NaN;
    corners[id] = Number.isFinite(v) ? clamp(v, 0, 1) : DEFAULT_CORNERS[id];
  }
  pet.silkCorners = corners;
  pet.silkStrands = Number.isFinite(pet?.silkStrands) && pet.silkStrands >= 0 ? Math.round(pet.silkStrands) : 12;
  pet.lastSilkAt = Number.isFinite(pet?.lastSilkAt) && pet.lastSilkAt > 0
    ? pet.lastSilkAt
    : (Number.isFinite(pet?.updated) ? pet.updated : Date.now());
  return pet;
}

export function computeCornerCoverage(corners) {
  if (!corners) return 0;
  let sum = 0;
  for (const id of CORNER_IDS) {
    sum += clamp(Number(corners[id]) || 0, 0, 1);
  }
  return clamp(sum / CORNER_IDS.length, 0, 1);
}

export function getSilkStatus(pet) {
  const corners = pet?.silkCorners || DEFAULT_CORNERS;
  const coverage = computeCornerCoverage(corners);
  const percent = Math.round(coverage * 100);
  const strands = Number.isFinite(pet?.silkStrands) ? Math.max(0, Math.round(pet.silkStrands)) : 0;
  let stageLabel = 'Тонкие нити';
  if (percent >= 78) stageLabel = 'Густые угловые кружева';
  else if (percent >= 48) stageLabel = 'Уютная паутина в углах';
  else if (percent >= 22) stageLabel = 'Первые угловые сети';
  return {
    corners: {
      tl: clamp(Number(corners.tl) || 0, 0, 1),
      tr: clamp(Number(corners.tr) || 0, 0, 1),
      bl: clamp(Number(corners.bl) || 0, 0, 1),
      br: clamp(Number(corners.br) || 0, 0, 1)
    },
    coverage,
    percent,
    strands,
    stageLabel
  };
}

/**
 * Passive offline silk accumulation when returning to the terrarium after time away.
 */
export function applyPassiveSilkGrowth(pet, elapsedMs, now) {
  normalizeSilkData(pet);
  if (!Number.isFinite(elapsedMs) || elapsedMs <= 0) return pet;
  const hours = clamp(elapsedMs / 3600000, 0, 48);
  const speciesMul = pet.species === 'weaver' ? 1.35 : pet.species === 'funnel' ? 1.15 : 0.85;
  const delta = hours * 0.048 * speciesMul;
  if (delta > 0.0005) {
    const weights = pet.species === 'weaver'
      ? {tl: 1.15, tr: 1.35, bl: 0.75, br: 0.95}
      : pet.species === 'funnel'
        ? {tl: 0.75, tr: 0.85, bl: 1.35, br: 1.15}
        : {tl: 0.95, tr: 1.0, bl: 1.1, br: 1.15};
    for (const id of CORNER_IDS) {
      pet.silkCorners[id] = clamp(pet.silkCorners[id] + delta * weights[id], 0, 1);
    }
    pet.silkStrands = Math.round(pet.silkStrands + hours * 4 * speciesMul);
  }
  pet.lastSilkAt = Number.isFinite(now) ? now : Date.now();
  return pet;
}

export function applySilkBurst(pet, amount = 0.055, now = Date.now()) {
  normalizeSilkData(pet);
  const speciesMul = pet.species === 'weaver' ? 1.25 : pet.species === 'funnel' ? 1.1 : 0.95;
  const boost = clamp(amount * speciesMul, 0, 0.25);
  for (const id of CORNER_IDS) {
    pet.silkCorners[id] = clamp(pet.silkCorners[id] + boost * (0.8 + (id.startsWith('b') ? 0.3 : 0.15)), 0, 1);
  }
  pet.silkStrands = Math.round(pet.silkStrands + 5);
  pet.lastSilkAt = now;
  return getSilkStatus(pet);
}

export function clearSilkWebs(pet, now = Date.now()) {
  normalizeSilkData(pet);
  pet.silkCorners = {tl: 0.02, tr: 0.02, bl: 0.03, br: 0.02};
  pet.lastSilkAt = now;
  return getSilkStatus(pet);
}

/**
 * Runtime real-time silk simulation state (tracks live spider dragline trails & corner growth).
 */
export function createSilkState(initialCorners = null) {
  const corners = {};
  for (const id of CORNER_IDS) {
    const v = initialCorners ? Number(initialCorners[id]) : NaN;
    corners[id] = Number.isFinite(v) ? clamp(v, 0, 1) : DEFAULT_CORNERS[id];
  }
  return {
    species: null,
    // Array of disconnected polylines (strokes) so switching species or teleporting never draws a stretch line
    strokes: [],
    activeStroke: null,
    lastSpinneret: null,
    distanceAccum: 0,
    totalSegments: 0,
    corners,
    cornerVersion: 1,
    lastPersistedVersion: 0,
    elapsedSec: 0,
    spinRate: 0
  };
}

export function resetSilkTrails(silk, corners = null) {
  silk.strokes = [];
  silk.activeStroke = null;
  silk.lastSpinneret = null;
  silk.distanceAccum = 0;
  silk.totalSegments = 0;
  if (corners) {
    for (const id of CORNER_IDS) {
      if (Number.isFinite(corners[id])) {
        silk.corners[id] = clamp(corners[id], 0, 1);
      }
    }
    silk.cornerVersion++;
  }
}

/**
 * Advances live procedural silk trail laying and gradual corner web accumulation.
 * Pure & zero-DOM: works identically in headless tests, Three.js 3D, and 2D fallback!
 */
export function stepProceduralSilk(silk, input, dtSec) {
  const dt = clamp(Number.isFinite(dtSec) ? dtSec : 0.016, 0.001, 0.12);
  silk.elapsedSec += dt;

  const {
    species = 'jumper',
    spinneretPos,
    onWeb = false,
    isMoving = false,
    isSpinning = false,
    isSleeping = false,
    moodState = 'calm',
    surfaceHeightFn = null
  } = input;

  if (!spinneretPos || !Number.isFinite(spinneretPos.x)) return silk;

  // Break stroke cleanly on species switch or large teleport (> 2.2 world units)
  const switched = silk.species !== null && silk.species !== species;
  silk.species = species;

  const prev = silk.lastSpinneret;
  const moveDist = prev
    ? Math.hypot(spinneretPos.x - prev.x, spinneretPos.y - prev.y, spinneretPos.z - prev.z)
    : 0;

  if (switched || moveDist > 2.2 || isSleeping) {
    silk.activeStroke = null;
    silk.lastSpinneret = {x: spinneretPos.x, y: spinneretPos.y, z: spinneretPos.z};
    silk.distanceAccum = 0;
    if (isSleeping) {
      silk.spinRate = 0;
      return silk;
    }
  }

  // Compute organic anchor point slightly suspended above moss cushions so threads catch light cleanly
  const makeAnchor = (pt) => {
    let ay = pt.y;
    if (!onWeb) {
      const groundY = typeof surfaceHeightFn === 'function' ? surfaceHeightFn(pt.x, pt.z) : Math.max(0.14, pt.y - 0.18);
      ay = Math.max(groundY + 0.085, Math.min(pt.y, groundY + 0.24));
    }
    return {
      x: clamp(pt.x, -SILK_BOUNDS.halfW + 0.25, SILK_BOUNDS.halfW - 0.25),
      y: clamp(ay, 0.08, SILK_BOUNDS.height - 0.2),
      z: clamp(pt.z, -SILK_BOUNDS.halfD + 0.25, SILK_BOUNDS.halfD - 0.25),
      age: 0,
      onWeb
    };
  };

  // Start a new silk dragline stroke if moving or actively spinning
  const shouldEmit = isMoving || isSpinning || moveDist > 0.012;
  if (shouldEmit && !silk.activeStroke) {
    const startAnchor = makeAnchor(spinneretPos);
    const stroke = {points: [startAnchor], species};
    silk.strokes.push(stroke);
    silk.activeStroke = stroke;
  }

  // Drop new trail anchor points every ~0.38 world units of travel
  let newPointDropped = false;
  if (silk.activeStroke && moveDist > 0.002) {
    silk.distanceAccum += moveDist;
    const spacing = species === 'weaver' ? 0.34 : 0.42;
    if (silk.distanceAccum >= spacing) {
      silk.distanceAccum = 0;
      silk.activeStroke.points.push(makeAnchor(spinneretPos));
      newPointDropped = true;
    }
  }

  silk.lastSpinneret = {x: spinneretPos.x, y: spinneretPos.y, z: spinneretPos.z};

  // Age all trail anchors gently; keep total point count bounded to MAX_TRAIL_POINTS
  let totalPoints = 0;
  for (let i = 0; i < silk.strokes.length; i++) {
    const pts = silk.strokes[i].points;
    for (let j = 0; j < pts.length; j++) {
      pts[j].age += dt;
    }
    totalPoints += pts.length;
  }

  // Trim oldest anchors cleanly so trails gracefully feed into the corner webs without infinite growth
  while (totalPoints > MAX_TRAIL_POINTS && silk.strokes.length > 0) {
    const oldest = silk.strokes[0];
    if (oldest.points.length > 2) {
      oldest.points.shift();
      totalPoints--;
    } else if (silk.strokes.length > 1) {
      totalPoints -= oldest.points.length;
      silk.strokes.shift();
    } else {
      break;
    }
  }

  // Recompute active trail segment count (including live tether from last anchor to spinnerets)
  let segCount = 0;
  for (let i = 0; i < silk.strokes.length; i++) {
    const len = silk.strokes[i].points.length;
    if (len >= 2) segCount += len - 1;
  }
  if (silk.activeStroke && silk.activeStroke.points.length >= 1) {
    const lastPt = silk.activeStroke.points[silk.activeStroke.points.length - 1];
    if (Math.hypot(spinneretPos.x - lastPt.x, spinneretPos.y - lastPt.y, spinneretPos.z - lastPt.z) > 0.08) {
      segCount += 1;
    }
  }
  silk.totalSegments = segCount;

  // Gradual procedural corner web filling driven by elapsed time + spider locomotion/spinning!
  const speciesRate = species === 'weaver' ? 1.45 : species === 'funnel' ? 1.22 : 1.0;
  const moodMul = moodState === 'joyful' ? 1.32 : moodState === 'shy' ? 0.72 : moodState === 'hiding' ? 0.55 : 1.0;
  const activeBonus = (isSpinning ? 0.011 : 0) + (newPointDropped ? 0.0085 : 0) + moveDist * 0.005;
  const passiveBase = 0.0016 * dt;
  const totalGrowth = (passiveBase + activeBonus) * speciesRate * moodMul;
  silk.spinRate = totalGrowth / Math.max(dt, 0.001);

  if (totalGrowth > 0) {
    let changed = false;
    for (const id of CORNER_IDS) {
      const def = CORNER_DEFS[id];
      const dist = Math.hypot(
        spinneretPos.x - def.biasX,
        (spinneretPos.y - def.biasY) * 0.7,
        spinneretPos.z - def.biasZ
      );
      // Closer corners accumulate silk noticeably faster, while all corners slowly accumulate gossamer over time
      const proxWeight = 0.42 + 1.35 / (1 + dist * 0.24);
      // Orb weavers favor upper corners slightly; ground/funnel spiders favor lower corners slightly
      const verticalAffinity =
        species === 'weaver'
          ? (id.startsWith('t') ? 1.28 : 0.78)
          : species === 'funnel'
            ? (id === 'bl' ? 1.32 : id === 'br' ? 1.12 : 0.8)
            : 1.0;
      const before = silk.corners[id];
      const after = clamp(before + totalGrowth * proxWeight * verticalAffinity, 0, 1);
      if (after - before > 1e-6) {
        silk.corners[id] = after;
        changed = true;
      }
    }
    if (changed) {
      silk.cornerVersion++;
    }
  }

  return silk;
}

/**
 * Generates deterministic 3D silk strand segments for a given corner and density [0..1].
 * Returns { segments: [[ax,ay,az, bx,by,bz, strength], ...], dewPoints: [[x,y,z, scale], ...] }.
 * Every segment stays strictly inside the vivarium enclosure bounds and forms natural catenary-sagged cobwebs.
 */
export function buildCornerWebGeometryData(cornerId, density) {
  const def = CORNER_DEFS[cornerId];
  const d = clamp(Number(density) || 0, 0, 1);
  if (!def || d < 0.015) return {segments: [], dewPoints: []};

  const rand = makeRand(def.seed);
  const [ox, oy, oz] = def.apex;
  const [ax, ay, az] = def.axisA;
  const [bx, by, bz] = def.axisB;
  const [cx, cy, cz] = def.axisC;

  // Reach expands progressively as density grows from 0 -> 1
  const reachScale = 0.38 + 0.62 * Math.pow(d, 0.72);
  const sA = def.spanA * reachScale;
  const sB = def.spanB * reachScale;
  const sC = def.spanC * reachScale;

  const ptOn = (axis, span, u, jitter = 0.04) => {
    const r1 = (rand() - 0.5) * jitter;
    const r2 = (rand() - 0.5) * jitter;
    return [
      clamp(ox + axis[0] * span * u + r1, -SILK_BOUNDS.halfW + 0.08, SILK_BOUNDS.halfW - 0.08),
      clamp(oy + axis[1] * span * u + r2, 0.14, SILK_BOUNDS.height - 0.06),
      clamp(oz + axis[2] * span * u + r1, -SILK_BOUNDS.halfD + 0.08, SILK_BOUNDS.halfD - 0.08)
    ];
  };

  const segments = [];
  const dewPoints = [];
  const pull = def.inwardPull ?? 0.28;

  // Concave scalloped Bezier arc pulling inward toward the corner apex + gravity sag (authentic cobweb shape!)
  const pushConcaveArc = (p0, p1, pullAmount, sagAmount, strength, subdivs = 3) => {
    const mx = (p0[0] + p1[0]) * 0.5;
    const my = (p0[1] + p1[1]) * 0.5;
    const mz = (p0[2] + p1[2]) * 0.5;
    const ctrl = [
      mx + (ox - mx) * pullAmount,
      clamp(my + (oy - my) * pullAmount + sagAmount, 0.12, SILK_BOUNDS.height - 0.05),
      mz + (oz - mz) * pullAmount
    ];
    let prev = p0;
    for (let s = 1; s <= subdivs; s++) {
      const t = s / subdivs;
      const omt = 1 - t;
      const cur = [
        omt * omt * p0[0] + 2 * omt * t * ctrl[0] + t * t * p1[0],
        clamp(omt * omt * p0[1] + 2 * omt * t * ctrl[1] + t * t * p1[1], 0.12, SILK_BOUNDS.height - 0.05),
        omt * omt * p0[2] + 2 * omt * t * ctrl[2] + t * t * p1[2]
      ];
      segments.push([prev[0], prev[1], prev[2], cur[0], cur[1], cur[2], strength]);
      prev = cur;
    }
    return ctrl;
  };

  // 1. Curved concave scalloped web tiers clinging organically to the 3 glass/bank corner planes
  const bridgeTiers = Math.max(2, Math.round(2 + d * 5));
  const ringPtsA = [];
  const ringPtsB = [];
  const ringPtsC = [];

  for (let i = 1; i <= bridgeTiers; i++) {
    const u = Math.pow(i / (bridgeTiers + 0.18), 0.92) * (0.92 + rand() * 0.10);
    const pA = ptOn([ax, ay, az], sA, u, 0.07);
    const pB = ptOn([bx, by, bz], sB, u, 0.07);
    const pC = ptOn([cx, cy, cz], sC, u, 0.07);
    ringPtsA.push(pA);
    ringPtsB.push(pB);
    ringPtsC.push(pC);

    const isOuter = i === bridgeTiers;
    const tierPull = isOuter ? pull * 1.18 : pull * (0.72 + u * 0.35);
    const tierStrength = clamp(0.42 + d * 0.44 - (i / bridgeTiers) * 0.16, 0.24, 0.90);

    // Face AB (top ceiling / mossy floor hammock)
    const cAB = pushConcaveArc(pA, pB, tierPull, def.sag * (0.45 + u * 0.5), tierStrength, 3);
    // Face AC (rear glass wall scalloped cobweb)
    pushConcaveArc(pA, pC, tierPull * 1.08, def.sag * 0.45 * u, tierStrength * 0.92, 3);
    // Face BC (side glass wall scalloped cobweb)
    pushConcaveArc(pB, pC, tierPull * 1.08, def.sag * 0.45 * u, tierStrength * 0.92, 3);

    if (d > 0.34 && i % 2 === 0 && dewPoints.length < 8) {
      dewPoints.push([cAB[0], cAB[1], cAB[2], 0.72 + rand() * 0.42]);
    }
  }

  // 2. Organic radial anchor spokes fanning gently from the corner apex to the scalloped outer edge
  const spokeCount = Math.max(3, Math.round(3 + d * 6));
  const spokeEnds = [];
  for (let i = 0; i < spokeCount; i++) {
    const f1 = (i + 0.32 + rand() * 0.34) / spokeCount;
    const wA = Math.cos(f1 * Math.PI * 0.5);
    const wB = Math.sin(f1 * Math.PI * 0.5);
    const wC = 0.24 + (i % 3) * 0.22 + rand() * 0.12;
    const inv = 1 / (wA + wB + wC);
    const reachMul = 0.88 + rand() * 0.20;
    const end = [
      clamp(ox + (ax * sA * wA + bx * sB * wB + cx * sC * wC) * inv * reachMul, -SILK_BOUNDS.halfW + 0.1, SILK_BOUNDS.halfW - 0.1),
      clamp(oy + (ay * sA * wA + by * sB * wB + cy * sC * wC) * inv * reachMul, 0.14, SILK_BOUNDS.height - 0.06),
      clamp(oz + (az * sA * wA + bz * sB * wB + cz * sC * wC) * inv * reachMul, -SILK_BOUNDS.halfD + 0.1, SILK_BOUNDS.halfD - 0.1)
    ];
    spokeEnds.push(end);
    pushConcaveArc([ox, oy, oz], end, 0.05, def.sag * 0.25, 0.48 + d * 0.32, 2);
  }

  // 3. Delicate concave hammock spiral cross-threads connecting adjacent spokes inside the corner pocket
  if (d >= 0.22 && spokeEnds.length >= 2) {
    const rings = Math.max(1, Math.round(1 + (d - 0.18) * 4.5));
    for (let r = 1; r <= rings; r++) {
      const t = (r / (rings + 0.35)) * 0.90;
      for (let i = 0; i < spokeEnds.length - 1; i++) {
        const e0 = spokeEnds[i];
        const e1 = spokeEnds[i + 1];
        const q0 = [ox + (e0[0] - ox) * t, oy + (e0[1] - oy) * t, oz + (e0[2] - oz) * t];
        const q1 = [ox + (e1[0] - ox) * t, oy + (e1[1] - oy) * t, oz + (e1[2] - oz) * t];
        pushConcaveArc(q0, q1, 0.16, def.sag * 0.38 * t, 0.38 + d * 0.32, 2);
      }
    }
  }

  // 4. Fine wispy cobweb lace filaments draping inside mature corners (density >= 0.55)
  if (d >= 0.55 && ringPtsA.length >= 2) {
    const laceCount = Math.round((d - 0.5) * 14);
    for (let i = 0; i < laceCount; i++) {
      const p0 = ringPtsA[i % ringPtsA.length];
      const p1 = ringPtsC[(i + 1) % ringPtsC.length];
      const p2 = ringPtsB[(i + 2) % ringPtsB.length];
      const midA = [(p0[0] + p1[0] + ox) / 3, (p0[1] + p1[1] + oy) / 3, (p0[2] + p1[2] + oz) / 3];
      const midB = [(p1[0] + p2[0] + ox) / 3, (p1[1] + p2[1] + oy) / 3, (p1[2] + p2[2] + oz) / 3];
      pushConcaveArc(midA, midB, 0.18, def.sag * 0.52, 0.32 + d * 0.26, 2);
    }
  }

  return {segments, dewPoints};
}

/**
 * Extracts flat 3D line segment tuples [[ax,ay,az, bx,by,bz, freshness], ...] from active silk trails
 * so both Three.js InstancedMesh and 2D Canvas fallback can draw them with zero extra math!
 */
export function extractTrailSegments(silk, liveSpinneretPos = null, surfaceHeightFn = null) {
  const out = [];
  if (!silk || !Array.isArray(silk.strokes)) return out;

  for (let sIdx = 0; sIdx < silk.strokes.length; sIdx++) {
    const stroke = silk.strokes[sIdx];
    const pts = stroke.points;
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i];
      const b = pts[i + 1];
      const midX = (a.x + b.x) * 0.5;
      const midZ = (a.z + b.z) * 0.5;
      const sag = a.onWeb ? -0.025 : -0.008;
      const groundMid = typeof surfaceHeightFn === 'function' ? surfaceHeightFn(midX, midZ) + 0.075 : 0.10;
      const midY = a.onWeb
        ? (a.y + b.y) * 0.5 + sag
        : Math.max(groundMid, (a.y + b.y) * 0.5 + sag);
      const freshness = clamp(1 - a.age / 55, 0.32, 1);
      out.push([a.x, a.y, a.z, midX, midY, midZ, freshness]);
      out.push([midX, midY, midZ, b.x, b.y, b.z, freshness]);
      if (out.length >= MAX_TRAIL_SEGMENTS - 2) return out;
    }
  }

  // Live glistening dragline strand directly connected to the spider's spinnerets
  if (silk.activeStroke && silk.activeStroke.points.length >= 1 && liveSpinneretPos) {
    const last = silk.activeStroke.points[silk.activeStroke.points.length - 1];
    const dist = Math.hypot(
      liveSpinneretPos.x - last.x,
      liveSpinneretPos.y - last.y,
      liveSpinneretPos.z - last.z
    );
    if (dist > 0.05 && dist < 2.2) {
      out.push([last.x, last.y, last.z, liveSpinneretPos.x, liveSpinneretPos.y, liveSpinneretPos.z, 1.0]);
    }
  }

  return out;
}
