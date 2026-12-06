import {clamp} from './catalog.mjs';

/**
 * Pure arachnid biomechanics, 3-joint leg inverse kinematics, alternating
 * tetrapod gait, and lifelike species-specific micro-behavior controller.
 * Zero DOM / Three.js dependencies so it can be unit-tested cleanly in Node.
 */

export const SPECIES_LEG_SPECS = {
  // Phidippus regius: stout powerful legs I & IV, compact stance
  jumper: {
    bodyHeight: 0.34,
    hipY: 0.32,
    hips: [
      {x: 0.25, z: 0.20, yaw: 0.86, reach: 0.72, femur: 0.44, tibia: 0.38, tarsus: 0.28, thickness: 1.24},
      {x: 0.12, z: 0.24, yaw: 0.30, reach: 0.68, femur: 0.38, tibia: 0.34, tarsus: 0.26, thickness: 1.00},
      {x: -0.02, z: 0.23, yaw: -0.28, reach: 0.70, femur: 0.40, tibia: 0.36, tarsus: 0.28, thickness: 1.02},
      {x: -0.15, z: 0.19, yaw: -0.84, reach: 0.82, femur: 0.48, tibia: 0.44, tarsus: 0.32, thickness: 1.14}
    ]
  },
  // Araneus diadematus: long graceful tapered orb-weaving legs, wide X-stance
  weaver: {
    bodyHeight: 0.40,
    hipY: 0.37,
    hips: [
      {x: 0.22, z: 0.18, yaw: 0.94, reach: 1.08, femur: 0.64, tibia: 0.56, tarsus: 0.44, thickness: 0.96},
      {x: 0.10, z: 0.21, yaw: 0.38, reach: 0.96, femur: 0.56, tibia: 0.50, tarsus: 0.38, thickness: 0.90},
      {x: -0.02, z: 0.20, yaw: -0.32, reach: 0.74, femur: 0.44, tibia: 0.40, tarsus: 0.30, thickness: 0.84},
      {x: -0.14, z: 0.17, yaw: -0.92, reach: 1.00, femur: 0.60, tibia: 0.52, tarsus: 0.40, thickness: 0.94}
    ]
  },
  // Agelena / Tegenaria: fast long spiny running legs, low predatory profile
  funnel: {
    bodyHeight: 0.31,
    hipY: 0.29,
    hips: [
      {x: 0.26, z: 0.20, yaw: 0.92, reach: 0.98, femur: 0.56, tibia: 0.50, tarsus: 0.40, thickness: 0.94},
      {x: 0.12, z: 0.23, yaw: 0.32, reach: 0.90, femur: 0.52, tibia: 0.46, tarsus: 0.36, thickness: 0.90},
      {x: -0.03, z: 0.22, yaw: -0.30, reach: 0.92, femur: 0.53, tibia: 0.47, tarsus: 0.36, thickness: 0.92},
      {x: -0.17, z: 0.18, yaw: -0.90, reach: 1.12, femur: 0.64, tibia: 0.58, tarsus: 0.45, thickness: 1.02}
    ]
  }
};

export function getLegSpecs(species) {
  return SPECIES_LEG_SPECS[species] || SPECIES_LEG_SPECS.jumper;
}

/**
 * Analytic 3-segment arachnid leg IK in hip-local 2D radial plane (R = outward, Y = up).
 * Given target radial distance R > 0 and vertical drop dy = targetY - hipY,
 * computes smooth femur pitch (angle from horizontal, positive = upward),
 * knee bend (patella+tibia angle relative to femur, negative = downward),
 * and ankle bend (metatarsus+tarsus angle relative to tibia, curling cleanly onto ground).
 */
export function solveArachnidLegIK(targetR, targetDy, femurLen, tibiaLen, tarsusLen) {
  // Split total lower leg into tibia + tarsus with a subtle natural inward/vertical tarsal plant
  const lowerLen = tibiaLen + tarsusLen * 0.86;
  const maxReach = (femurLen + lowerLen) * 0.97;
  const minReach = Math.abs(femurLen - lowerLen) + 0.08;

  const r = Math.max(0.14, targetR);
  let dist = Math.hypot(r, targetDy);
  let clampedR = r;
  let clampedDy = targetDy;
  if (dist > maxReach) {
    const s = maxReach / dist;
    clampedR *= s;
    clampedDy *= s;
    dist = maxReach;
  } else if (dist < minReach) {
    const s = minReach / Math.max(1e-4, dist);
    clampedR *= s;
    clampedDy *= s;
    dist = minReach;
  }

  // Law of cosines for spider knee-UP elbow configuration (femur arches high above hip!)
  const cosAlpha = clamp(
    (femurLen * femurLen + dist * dist - lowerLen * lowerLen) / (2 * femurLen * dist),
    -0.98,
    0.98
  );
  const cosBeta = clamp(
    (femurLen * femurLen + lowerLen * lowerLen - dist * dist) / (2 * femurLen * lowerLen),
    -0.98,
    0.98
  );

  const baseAngle = Math.atan2(clampedDy, clampedR);
  const femurPitch = baseAngle + Math.acos(cosAlpha); // radians above horizontal (+Y)
  const interiorKnee = Math.acos(cosBeta); // interior angle between femur and lower leg
  const kneeBend = -(Math.PI - interiorKnee); // negative bends tibia downward from femur line

  // Tarsus/metatarsus gently angles more steeply downward so tip touches moss delicately
  const tibiaWorldAngle = femurPitch + kneeBend;
  const desiredTarsusAngle = clamp(tibiaWorldAngle - 0.32, -Math.PI * 0.49, -0.35);
  const ankleBend = clamp(desiredTarsusAngle - tibiaWorldAngle, -0.75, 0.25);

  return {femurPitch, kneeBend, ankleBend};
}

/**
 * Alternating tetrapod gait phase for real 8-legged spiders:
 * Group A = (L0, R1, L2, R3), Group B = (R0, L1, R2, L3), 180 deg out of phase,
 * with small organic metachronal lag from front to rear legs.
 */
export function computeTetrapodPhase(gaitCycle, side, idx) {
  const isGroupA = (side > 0 ? idx % 2 === 0 : idx % 2 === 1);
  const groupOffset = isGroupA ? 0 : Math.PI;
  const metachronalLag = idx * 0.24;
  return gaitCycle + groupOffset - metachronalLag;
}

export function createBehaviorState() {
  return {
    gaitPhase: 0,
    prevX: null,
    prevZ: null,
    speed: 0,
    idleMode: 'rest', // 'rest' | 'scan' | 'groom' | 'pluck' | 'stretch' | 'dance'
    idleTimer: 2.2,
    idleDuration: 2.2,
    idlePhase: 0,
    groomSide: 1,
    groomPhase: 0,
    scanTargetYaw: 0,
    scanTargetTilt: 0,
    headYaw: 0,
    headTilt: 0,
    headRoll: 0,
    cursorAttention: 0,
    cursorWave: 0,
    cursorWaveSide: 1,
    cursorWavePhase: 0,
    abdomenPulse: 0,
    breathePhase: 0,
    dancePhase: 0,
    digPhase: 0,
    drinkPhase: 0,
    baskPhase: 0,
    threatPhase: 0,
    spinPhase: 0,
    lastClip: 'idle',
    startleEnergy: 0
  };
}

export function computeDancePoseMetrics(phase, reduced = false) {
  if (reduced) {
    return {
      legLiftL: 0.65,
      legLiftR: 0.65,
      rapidWaveL: 0,
      rapidWaveR: 0,
      splayL: 0.25,
      splayR: 0.25,
      palpDrum: 0.35,
      swayX: 0,
      abdomenYaw: 0,
      abdomenLift: 0.26,
      headTilt: 0.12,
      bounceY: 0.04
    };
  }
  const p = Number.isFinite(phase) ? phase : 0;
  // Iconic Salticidae courtship display: rapid high-tempo front-leg semaphore bursts + sidestep rhythm + raised abdomen shimmy
  const baseL = 0.5 + 0.5 * Math.sin(p * 6.4);
  const baseR = 0.5 + 0.5 * Math.sin(p * 6.4 + Math.PI * 0.85);
  const rapidWaveL = Math.sin(p * 19.2);
  const rapidWaveR = Math.sin(p * 19.2 + Math.PI * 0.92);
  const splayL = Math.sin(p * 12.8);
  const splayR = Math.sin(p * 12.8 + Math.PI);
  return {
    legLiftL: clamp(baseL + Math.max(0, rapidWaveL) * 0.16, 0, 1.16),
    legLiftR: clamp(baseR + Math.max(0, rapidWaveR) * 0.16, 0, 1.16),
    rapidWaveL,
    rapidWaveR,
    splayL,
    splayR,
    palpDrum: Math.sin(p * 18.4),
    swayX: Math.sin(p * 3.8) * 0.19,
    abdomenYaw: Math.sin(p * 11.2) * 0.34,
    abdomenLift: 0.26 + Math.abs(Math.sin(p * 6.4)) * 0.18,
    headTilt: Math.sin(p * 3.8) * 0.24,
    bounceY: Math.abs(Math.sin(p * 7.6)) * 0.095
  };
}

/**
 * Pure procedural choreography for jumping spider paw grooming:
 * alternates left/right front leg I, lifts tarsus cleanly between fuzzy pedipalps
 * and chelicerae, and performs rapid tactile brushing strokes with a cute head tilt.
 */
export function computeGroomPoseMetrics(phase, preferredSide = 1, reduced = false) {
  const baseSide = preferredSide >= 0 ? 1 : -1;
  if (reduced) {
    return {
      activeSide: baseSide,
      rubCycle: 0,
      strokeArc: 0.55,
      legLift: 0.14,
      legInward: 0.56,
      legReachScale: 0.54,
      palpStroke: 0.25,
      jawNibble: 0.06,
      headYaw: -baseSide * 0.14,
      headTilt: -0.11,
      headRoll: baseSide * 0.14,
      bodyPitch: -0.05
    };
  }
  const p = Math.max(0, Number.isFinite(phase) ? phase : 0);
  const cycleIndex = Math.floor(p / 1.65);
  const activeSide = cycleIndex % 2 === 0 ? baseSide : -baseSide;
  const rubCycle = Math.sin(p * 15.5);
  const strokeArc = 0.5 + 0.5 * Math.sin(p * 7.8);
  return {
    activeSide,
    rubCycle,
    strokeArc,
    legLift: 0.10 + strokeArc * 0.16 + rubCycle * 0.05,
    legInward: 0.52 + strokeArc * 0.12 + rubCycle * 0.06,
    legReachScale: 0.50 + strokeArc * 0.10 + rubCycle * 0.04,
    palpStroke: Math.sin(p * 15.5 + 0.55),
    jawNibble: Math.sin(p * 17.2) * 0.16,
    headYaw: -activeSide * (0.14 + strokeArc * 0.06),
    headTilt: -0.10 - strokeArc * 0.06,
    headRoll: activeSide * (0.15 + rubCycle * 0.03),
    bodyPitch: -0.055 - strokeArc * 0.025
  };
}

/**
 * Computes real-time Tamagotchi cursor curiosity & tracking response for the 3D spider.
 * Jumping spiders (Salticidae) actively pivot their body toward the cursor, cock their
 * head sideways, drum pedipalps, and wave a curious front leg when hovered closely.
 */
export function computeCursorReactionMetrics(input = {}) {
  const {
    species = 'jumper',
    cursorActive = false,
    dx = 0,
    dy = 0,
    dz = 0,
    spiderYaw = 0,
    cursorSpeed = 0,
    mode = 'awake',
    clip = 'idle',
    foodPhase = null,
    reduced = false
  } = input;

  const busyClip =
    clip === 'sleep' ||
    clip === 'hide' ||
    clip === 'dance' ||
    clip === 'groom' ||
    clip === 'dig' ||
    clip === 'drink' ||
    clip === 'bask' ||
    clip === 'threat' ||
    clip === 'spin_happy' ||
    clip === 'jump';

  if (!cursorActive || mode === 'sleeping' || busyClip || !!foodPhase) {
    return {
      tracking: false,
      attention: 0,
      targetBodyYaw: spiderYaw,
      bodyYawDelta: 0,
      headYaw: 0,
      headPitch: 0,
      headRoll: 0,
      palpExcitement: 0,
      frontLegWave: 0,
      frontLegSide: 1,
      proximity: 0
    };
  }

  const distXZ = Math.hypot(dx, dz);
  const targetBodyYaw = distXZ > 0.05 ? Math.atan2(-dz, dx) : spiderYaw;
  const bodyYawDelta = wrapAngleRad(targetBodyYaw - spiderYaw);
  const proximity = clamp(1 - distXZ / 6.4, 0, 1);
  const speedBoost = clamp(Math.max(0, cursorSpeed) / 7.5, 0, 1);

  if (species === 'jumper') {
    const attention = clamp(0.46 + proximity * 0.38 + speedBoost * 0.24, 0, 1);
    const headYaw = clamp(bodyYawDelta * 0.72, -0.56, 0.56);
    const headPitch = clamp(Math.atan2(dy, Math.max(0.65, distXZ)) * 0.85, -0.26, 0.44);
    const headRoll = reduced
      ? 0
      : clamp(
          Math.sin(bodyYawDelta) * 0.24 +
            (proximity > 0.32 ? Math.sign(bodyYawDelta || 1) * 0.14 * proximity : 0),
          -0.32,
          0.32
        );
    const palpExcitement = reduced ? 0 : clamp(attention * (0.52 + speedBoost * 0.48), 0, 1);
    const frontLegWave = reduced
      ? 0
      : clamp((proximity - 0.34) * 1.45 + speedBoost * 0.42, 0, 1);
    const frontLegSide = bodyYawDelta >= 0 ? -1 : 1;
    return {
      tracking: true,
      attention,
      targetBodyYaw,
      bodyYawDelta,
      headYaw,
      headPitch,
      headRoll,
      palpExcitement,
      frontLegWave,
      frontLegSide,
      proximity
    };
  }

  const mildScale = species === 'funnel' ? 0.42 : 0.3;
  const attention = clamp((0.24 + proximity * 0.28) * (mildScale / 0.42), 0, 0.55);
  return {
    tracking: true,
    attention,
    targetBodyYaw,
    bodyYawDelta,
    headYaw: clamp(bodyYawDelta * mildScale, -0.28, 0.28),
    headPitch: clamp(Math.atan2(dy, Math.max(0.8, distXZ)) * mildScale * 0.7, -0.14, 0.2),
    headRoll: 0,
    palpExcitement: reduced ? 0 : attention * 0.35,
    frontLegWave: 0,
    frontLegSide: 1,
    proximity
  };
}

export function computeDigPoseMetrics(phase, reduced = false) {
  if (reduced) {
    return {
      pitch: -0.24,
      rakeL: 0.4,
      rakeR: -0.4,
      bodySink: -0.14,
      shiver: 0
    };
  }
  const p = Number.isFinite(phase) ? phase : 0;
  return {
    pitch: -0.26 + Math.sin(p * 11.5) * 0.06,
    rakeL: Math.sin(p * 14.0),
    rakeR: Math.sin(p * 14.0 + Math.PI),
    bodySink: -0.15 + Math.sin(p * 7.0) * 0.03,
    shiver: Math.sin(p * 26.0) * 0.035
  };
}

export function computeDrinkPoseMetrics(phase, reduced = false) {
  if (reduced) {
    return {pitch: -0.24, sip: 0.4, bodySink: -0.09};
  }
  const p = Number.isFinite(phase) ? phase : 0;
  const sip = 0.5 + 0.5 * Math.sin(p * 5.2);
  return {
    pitch: -0.22 - sip * 0.08,
    sip,
    bodySink: -0.08 - sip * 0.035
  };
}

export function computeBaskPoseMetrics(phase, reduced = false) {
  if (reduced) {
    return {spread: 1.14, bodySink: -0.06, breathe: 0.01};
  }
  const p = Number.isFinite(phase) ? phase : 0;
  return {
    spread: 1.12 + Math.sin(p * 1.4) * 0.04,
    bodySink: -0.065 + Math.sin(p * 1.4) * 0.012,
    breathe: Math.sin(p * 1.6) * 0.024
  };
}

export function computeThreatPoseMetrics(phase, reduced = false) {
  if (reduced) {
    return {rearPitch: 0.38, raiseI: 0.52, raiseII: 0.24, fangSpread: 0.36, bodyLift: 0.09};
  }
  const p = Number.isFinite(phase) ? phase : 0;
  const pulse = 0.5 + 0.5 * Math.sin(p * 7.4);
  return {
    rearPitch: 0.34 + pulse * 0.1,
    raiseI: 0.46 + pulse * 0.16,
    raiseII: 0.20 + pulse * 0.1,
    fangSpread: 0.30 + pulse * 0.18,
    bodyLift: 0.08 + pulse * 0.04
  };
}

export function computeSpinHappyMetrics(phase, reduced = false) {
  if (reduced) {
    return {spinYaw: 0, hopY: 0.06, legWave: 0.4};
  }
  const p = Number.isFinite(phase) ? phase : 0;
  return {
    spinYaw: p * Math.PI * 2.2,
    hopY: Math.abs(Math.sin(p * 8.5)) * 0.16,
    legWave: 0.5 + 0.5 * Math.sin(p * 11.0)
  };
}

/**
 * Advances realistic arachnid micro-behaviors (grooming front legs, curious
 * head-tilting & cursor-tracking, silk plucking, alternating tetrapod gait clock,
 * and abdominal respiration). Pure function mutating `beh`.
 */
export function stepSpiderBehavior(beh, input, dtSec, random = Math.random) {
  const dt = clamp(Number.isFinite(dtSec) ? dtSec : 0.016, 0.001, 0.1);
  const {
    species = 'jumper',
    worldX = 0,
    worldZ = 0,
    clip = 'idle',
    mode = 'awake',
    foodPhase = null,
    web = 1,
    lookX = 0,
    lookY = 0,
    cursorReaction = null,
    moodState = 'calm',
    reduced = false
  } = input;

  // Measure actual world travel speed so leg stepping matches ground movement without skating!
  let instSpeed = 0;
  if (beh.prevX !== null && beh.prevZ !== null) {
    const d = Math.hypot(worldX - beh.prevX, worldZ - beh.prevZ);
    instSpeed = d / dt;
  }
  beh.prevX = worldX;
  beh.prevZ = worldZ;
  beh.speed += (instSpeed - beh.speed) * (1 - Math.exp(-14 * dt));

  const isSleeping = mode === 'sleeping' || clip === 'sleep';
  const isHiding = clip === 'hide';
  const isJoyful = moodState === 'joyful';
  const isWalking = clip === 'walk' || beh.speed > 0.22;
  const isDashing = foodPhase === 'dash' || foodPhase === 'drag';
  const isCrouching = foodPhase === 'crouch' || foodPhase === 'alert';
  const isWrapping = foodPhase === 'wrap';
  const isEating = foodPhase === 'eat';
  const isJumping = clip === 'jump' || foodPhase === 'pounce';
  const isDancing = clip === 'dance';
  const isGroomingClip = clip === 'groom';
  const isDigging = clip === 'dig';
  const isDrinking = clip === 'drink';
  const isBasking = clip === 'bask';
  const isThreat = clip === 'threat';
  const isSpinHappy = clip === 'spin_happy';

  // Advance tetrapod gait phase strictly proportional to movement speed (or weaving/wrapping/dancing/digging/grooming)
  if (!reduced) {
    if (isDashing) {
      beh.gaitPhase += dt * 32;
    } else if (isWalking) {
      beh.gaitPhase += dt * clamp(7.5 + beh.speed * 7.8, 8.5, 24);
    } else if (isWrapping) {
      beh.gaitPhase += dt * 16;
    }
    if (isDancing || beh.idleMode === 'dance') beh.dancePhase += dt;
    if (isGroomingClip || beh.idleMode === 'groom') beh.groomPhase += dt;
    if (isDigging) beh.digPhase += dt;
    if (isDrinking) beh.drinkPhase += dt;
    if (isBasking) beh.baskPhase += dt;
    if (isThreat) beh.threatPhase += dt;
    if (isSpinHappy) beh.spinPhase += dt;
    if (cursorReaction?.tracking && cursorReaction.frontLegWave > 0.08) {
      beh.cursorWavePhase += dt;
    }
    beh.breathePhase += dt * (isSleeping || isHiding || isBasking ? 1.15 : isCrouching || isDigging || isThreat ? 4.8 : isJoyful || isDancing || isSpinHappy ? 3.2 : 2.1);
  }

  // Trigger brief alert startle when transitioning into joy/touch/alert/dance/threat
  if (clip !== beh.lastClip) {
    if (clip === 'joy' || clip === 'dance' || clip === 'threat' || clip === 'spin_happy' || foodPhase === 'alert' || foodPhase === 'trapped') {
      beh.startleEnergy = 1.0;
    }
    if (clip === 'spin_happy') beh.spinPhase = 0;
    if (clip === 'groom') {
      beh.groomPhase = 0;
      beh.groomSide = random() > 0.5 ? 1 : -1;
    }
    beh.lastClip = clip;
  }
  beh.startleEnergy = Math.max(0, beh.startleEnergy - dt * 2.2);

  // Idle micro-behavior scheduler (only when awake & stationary without active hunt)
  const canIdleMicro = !reduced && !isSleeping && !isHiding && !isWalking && !foodPhase && clip === 'idle';
  if (!canIdleMicro) {
    beh.idleMode = 'rest';
    beh.idlePhase = 0;
  } else {
    beh.idleTimer -= dt * (isJoyful ? 1.55 : moodState === 'shy' ? 0.65 : 1.0);
    beh.idlePhase += dt;
    if (beh.idleTimer <= 0) {
      const r = random();
      if (species === 'jumper') {
        if (r < 0.34) {
          beh.idleMode = 'scan';
          beh.idleDuration = 2.0 + random() * 2.2;
          beh.scanTargetYaw = (random() - 0.5) * 0.72;
          beh.scanTargetTilt = (random() - 0.5) * 0.32;
        } else if (r < 0.58) {
          beh.idleMode = 'groom';
          beh.idleDuration = 2.2 + random() * 1.6;
          beh.groomSide = random() > 0.5 ? 1 : -1;
        } else if (r < (isJoyful ? 0.84 : 0.74)) {
          beh.idleMode = 'dance';
          beh.idleDuration = 2.6 + random() * 1.8;
        } else if (r < 0.90) {
          beh.idleMode = 'stretch';
          beh.idleDuration = 1.8 + random() * 1.1;
        } else {
          beh.idleMode = 'rest';
          beh.idleDuration = 1.4 + random() * 1.8;
        }
      } else if (species === 'weaver') {
        if (r < 0.42 && web >= 0.9) {
          beh.idleMode = 'pluck';
          beh.idleDuration = 1.6 + random() * 1.5;
          beh.groomSide = random() > 0.5 ? 1 : -1;
        } else if (r < 0.68) {
          beh.idleMode = 'groom';
          beh.idleDuration = 1.9 + random() * 1.4;
          beh.groomSide = random() > 0.5 ? 1 : -1;
        } else if (r < 0.84) {
          beh.idleMode = 'stretch';
          beh.idleDuration = 1.9 + random() * 1.2;
        } else {
          beh.idleMode = 'rest';
          beh.idleDuration = 2.2 + random() * 2.4;
        }
      } else {
        // Funnel spider: sentinel listening + leg-tap + grooming + stretch
        if (r < 0.38) {
          beh.idleMode = 'pluck';
          beh.idleDuration = 1.4 + random() * 1.2;
          beh.groomSide = random() > 0.5 ? 1 : -1;
        } else if (r < 0.62) {
          beh.idleMode = 'groom';
          beh.idleDuration = 1.8 + random() * 1.2;
          beh.groomSide = random() > 0.5 ? 1 : -1;
        } else if (r < 0.78) {
          beh.idleMode = 'stretch';
          beh.idleDuration = 1.8 + random() * 1.0;
        } else {
          beh.idleMode = 'rest';
          beh.idleDuration = 2.2 + random() * 2.6;
        }
      }
      beh.idleTimer = beh.idleDuration;
      beh.idlePhase = 0;
    }
  }

  // Curious gaze/prosoma orientation (Salticidae famously cock their head & lock eyes on movement!)
  const damp = reduced ? 1 : 1 - Math.exp(-8.5 * dt);
  let targetHeadYaw = 0;
  let targetHeadTilt = 0;
  let targetHeadRoll = 0;
  let targetCursorAttention = 0;
  let targetCursorWave = 0;
  const isGroomActive = isGroomingClip || beh.idleMode === 'groom';

  if (isSleeping) {
    targetHeadYaw = 0;
    targetHeadTilt = -0.14;
  } else if (isDrinking) {
    const dm = computeDrinkPoseMetrics(beh.drinkPhase, reduced);
    targetHeadYaw = 0;
    targetHeadTilt = -0.22 - dm.sip * 0.08;
  } else if (isThreat) {
    targetHeadYaw = 0;
    targetHeadTilt = 0.24;
  } else if (isBasking) {
    targetHeadYaw = Math.sin(beh.baskPhase * 0.7) * 0.12;
    targetHeadTilt = 0.08;
  } else if (isDigging) {
    const digM = computeDigPoseMetrics(beh.digPhase, reduced);
    targetHeadYaw = digM.rakeL * 0.14;
    targetHeadTilt = -0.24;
  } else if (isDancing || beh.idleMode === 'dance') {
    const dm = computeDancePoseMetrics(beh.dancePhase, reduced);
    targetHeadYaw = Math.sin(beh.dancePhase * 3.8) * 0.26;
    targetHeadTilt = 0.16 + dm.headTilt * 0.85;
    targetHeadRoll = dm.headTilt * 0.75;
  } else if (isGroomActive) {
    const gm = computeGroomPoseMetrics(isGroomingClip ? beh.groomPhase : beh.idlePhase, beh.groomSide, reduced);
    targetHeadYaw = gm.headYaw;
    targetHeadTilt = gm.headTilt;
    targetHeadRoll = gm.headRoll;
  } else if (isCrouching) {
    targetHeadYaw = 0;
    targetHeadTilt = 0.08;
  } else if (cursorReaction?.tracking && !isWalking && !isJumping && !isEating) {
    targetHeadYaw = cursorReaction.headYaw;
    targetHeadTilt = cursorReaction.headPitch;
    targetHeadRoll = cursorReaction.headRoll;
    targetCursorAttention = cursorReaction.attention;
    targetCursorWave = cursorReaction.frontLegWave;
    if (cursorReaction.frontLegWave > 0.12) {
      beh.cursorWaveSide = cursorReaction.frontLegSide;
    }
  } else if (beh.idleMode === 'scan') {
    targetHeadYaw = beh.scanTargetYaw + lookX * 0.25;
    targetHeadTilt = beh.scanTargetTilt + lookY * 0.14;
  } else if (!isWalking && !isJumping && !isEating) {
    const curiosity = species === 'jumper' ? 0.36 : species === 'funnel' ? 0.16 : 0.12;
    targetHeadYaw = clamp(lookX * curiosity, -0.44, 0.44);
    targetHeadTilt = clamp(-lookY * curiosity * 0.55, -0.2, 0.24);
  }
  beh.headYaw += (targetHeadYaw - beh.headYaw) * damp;
  beh.headTilt += (targetHeadTilt - beh.headTilt) * damp;
  beh.headRoll += (targetHeadRoll - beh.headRoll) * damp;
  beh.cursorAttention += (targetCursorAttention - beh.cursorAttention) * damp;
  beh.cursorWave += (targetCursorWave - beh.cursorWave) * damp;
  beh.abdomenPulse = reduced ? 0 : Math.sin(beh.breathePhase) * (isSleeping ? 0.022 : 0.032);

  return beh;
}

/**
 * Computes per-leg IK pose targets (hipYawDelta, femurPitch, kneeBend, ankleBend)
 * for all 8 legs based on species, behavior state, hunting phase, and movement.
 */
export function computeLegPose(spec, legSpec, side, idx, beh, state, reduced) {
  const isSleeping = state.mode === 'sleeping' || state.clip === 'sleep';
  const isHiding = state.clip === 'hide' || !!state.hiding;
  const foodPhase = state.food?.phase || null;
  const isWalking = state.clip === 'walk' || beh.speed > 0.22;
  const isDashing = foodPhase === 'dash' || foodPhase === 'drag';
  const isCrouching = foodPhase === 'crouch' || foodPhase === 'alert';
  const isJumping = state.clip === 'jump' || foodPhase === 'pounce' || (state.jump || 0) > 4;
  const isWrapping = foodPhase === 'wrap';
  const isEating = foodPhase === 'eat';
  const isJoy = state.clip === 'joy';
  const isDancing = state.clip === 'dance' || beh.idleMode === 'dance';
  const isGrooming = state.clip === 'groom' || beh.idleMode === 'groom';
  const isDigging = state.clip === 'dig';
  const isDrinking = state.clip === 'drink';
  const isBasking = state.clip === 'bask';
  const isThreat = state.clip === 'threat';
  const isSpinHappy = state.clip === 'spin_happy';
  const isStretching = state.clip === 'stretch' || beh.idleMode === 'stretch';
  const onWeb = state.species === 'weaver' && (state.y || 550) < 485;

  let targetR = legSpec.reach;
  let targetDy = -spec.hipY; // ground plane y = 0 relative to hipY
  let yawDelta = 0;

  if (isSleeping || isHiding) {
    // Cozy tucked resting / shelter-hiding pose
    targetR = legSpec.reach * (isHiding ? 0.62 : 0.54);
    targetDy = -spec.hipY * (isHiding ? 0.66 : 0.72);
    yawDelta = (idx < 2 ? 0.18 : -0.16) * side;
  } else if (isThreat) {
    // Playful arachnid defensive rearing pose: front pairs I & II raised wide showing fangs!
    const tm = computeThreatPoseMetrics(beh.threatPhase, reduced);
    if (idx === 0) {
      targetR = legSpec.reach * 0.96;
      targetDy = tm.raiseI;
      yawDelta = 0.26 * side;
    } else if (idx === 1) {
      targetR = legSpec.reach * 1.02;
      targetDy = tm.raiseII;
      yawDelta = 0.12 * side;
    } else {
      targetR = legSpec.reach * 1.08;
      targetDy = -spec.hipY * 0.96;
      yawDelta = -0.18 * side;
    }
  } else if (isDrinking) {
    // Lowered over the carved stone water dish, front legs resting gently on stone rim
    const dm = computeDrinkPoseMetrics(beh.drinkPhase, reduced);
    if (idx === 0) {
      targetR = legSpec.reach * 0.92;
      targetDy = -spec.hipY * 0.82 + dm.sip * 0.04;
      yawDelta = 0.22 * side;
    } else {
      targetR = legSpec.reach * 1.02;
      targetDy = -spec.hipY * 0.9;
    }
  } else if (isBasking) {
    // Relaxed flat sunlit sprawl absorbing heat lamp warmth
    const bm = computeBaskPoseMetrics(beh.baskPhase, reduced);
    targetR = legSpec.reach * bm.spread;
    targetDy = -spec.hipY * 0.78;
    yawDelta = (idx < 2 ? 0.14 : -0.14) * side;
  } else if (isSpinHappy) {
    // Joyful celebratory 360 twirl & hop!
    const sm = computeSpinHappyMetrics(beh.spinPhase, reduced);
    if (idx === 0) {
      targetR = legSpec.reach * 0.95;
      targetDy = 0.28 + sm.legWave * 0.18;
      yawDelta = 0.3 * side;
    } else {
      targetR = legSpec.reach * 1.04;
      targetDy = -spec.hipY + sm.hopY * 0.5;
      yawDelta = (idx === 1 ? 0.15 : -0.15) * side;
    }
  } else if (isJumping) {
    // Mid-air aerodynamic pounce: front legs reach forward to grasp prey, rear legs trail from spring push!
    if (idx === 0) {
      targetR = legSpec.reach * 1.18;
      targetDy = 0.18;
      yawDelta = 0.34 * side;
    } else if (idx === 1) {
      targetR = legSpec.reach * 1.05;
      targetDy = 0.04;
      yawDelta = 0.16 * side;
    } else {
      targetR = legSpec.reach * 1.14;
      targetDy = -0.18;
      yawDelta = -0.26 * side;
    }
  } else if (isDancing) {
    // Iconic Salticidae / Peacock jumping spider courtship dance with rapid front-leg semaphore bursts!
    const dm = computeDancePoseMetrics(beh.dancePhase, reduced);
    const wave = side > 0 ? dm.legLiftR : dm.legLiftL;
    const rapid = side > 0 ? dm.rapidWaveR : dm.rapidWaveL;
    const splay = side > 0 ? dm.splayR : dm.splayL;
    if (idx === 0) {
      // Front legs I raised high above prosoma with brisk high-frequency semaphore waves!
      targetR = legSpec.reach * (0.86 + wave * 0.16 + Math.abs(rapid) * 0.08);
      targetDy = 0.40 + wave * 0.28 + rapid * 0.13;
      yawDelta = (0.34 + (wave - 0.5) * 0.42 + splay * 0.22) * side;
    } else if (idx === 1) {
      // Legs II tap rhythmically in snappy sidestepping bounce
      const tap = reduced ? 0 : Math.max(0, Math.sin(beh.dancePhase * 10.4 + (side > 0 ? Math.PI : 0)));
      targetR = legSpec.reach * (1.02 + tap * 0.09);
      targetDy = -spec.hipY + tap * 0.13;
      yawDelta = (0.12 + dm.swayX * 0.9) * side;
    } else {
      // Rear legs III & IV braced wide with bouncy dance rhythm
      targetR = legSpec.reach * 1.06;
      targetDy = -spec.hipY - dm.bounceY * 0.35;
      yawDelta = (-0.1 + dm.swayX * 0.48) * side;
    }
  } else if (isGrooming) {
    // Lifelike Salticidae paw grooming: lifts one front tarsus right into chelicerae/pedipalps and brushes rapidly
    const gm = computeGroomPoseMetrics(
      state.clip === 'groom' ? beh.groomPhase : beh.idlePhase,
      beh.groomSide,
      reduced
    );
    if (idx === 0 && side === gm.activeSide) {
      targetR = legSpec.reach * gm.legReachScale;
      targetDy = gm.legLift;
      yawDelta = gm.legInward * side;
    } else if (idx === 0) {
      // Opposite front leg braces steadily for cute tripod balance
      targetR = legSpec.reach * 1.04;
      targetDy = -spec.hipY;
      yawDelta = 0.16 * side;
    } else {
      const shift = reduced ? 0 : Math.sin(beh.breathePhase + idx) * 0.015;
      targetR = legSpec.reach * 1.01 + shift;
      targetDy = -spec.hipY;
      yawDelta = (idx === 1 ? 0.05 : -0.06) * side;
    }
  } else if (isDigging) {
    // Funnel spider physically digging into earthen burrow pit!
    const digM = computeDigPoseMetrics(beh.digPhase, reduced);
    const rake = side > 0 ? digM.rakeR : digM.rakeL;
    if (idx === 0) {
      // Front legs I plunge forward-down and forcefully scrape soil backward
      targetR = legSpec.reach * (0.84 + rake * 0.26);
      targetDy = -spec.hipY - 0.12 + Math.max(0, -rake) * 0.22;
      yawDelta = (0.28 + rake * 0.36) * side;
    } else if (idx === 1) {
      // Legs II kick excavated earth clods outward & backward
      const kick = side > 0 ? digM.rakeL : digM.rakeR;
      targetR = legSpec.reach * (0.92 + kick * 0.18);
      targetDy = -spec.hipY - 0.06 + Math.max(0, kick) * 0.16;
      yawDelta = (-0.06 + kick * 0.28) * side;
    } else {
      // Hind legs III & IV dig firmly into the burrow rim for leverage
      targetR = legSpec.reach * 1.08;
      targetDy = -spec.hipY * 0.92;
      yawDelta = -0.18 * side;
    }
  } else if (isJoy && idx === 0) {
    // Jumping spider / arachnid celebratory front-leg wave!
    const wave = reduced ? 0.5 : Math.sin(beh.breathePhase * 5.2 + (side > 0 ? 0 : 1.1));
    targetR = legSpec.reach * 0.85;
    targetDy = 0.34 + wave * 0.16;
    yawDelta = (0.28 + wave * 0.14) * side;
  } else if (isCrouching) {
    // Predatory crouch: body lowers, knees arch high, front legs poised & tense
    targetR = legSpec.reach * (idx === 0 ? 1.06 : idx === 3 ? 0.86 : 0.95);
    targetDy = -spec.hipY * 0.62 + (idx === 0 ? 0.08 : 0);
    yawDelta = (idx === 0 ? 0.18 : idx === 3 ? -0.14 : 0) * side;
  } else if (isWrapping) {
    // Hind legs IV rapidly comb silk from spinnerets toward wrapped prey; front legs steady prey!
    const t = beh.gaitPhase;
    if (idx === 3) {
      const comb = reduced ? 0 : Math.sin(t + (side > 0 ? 0 : Math.PI));
      targetR = legSpec.reach * (0.82 + comb * 0.22);
      targetDy = -spec.hipY * 0.55 + Math.max(0, comb) * 0.26;
      yawDelta = (-0.25 + comb * 0.35) * side;
    } else if (idx === 0) {
      const hold = reduced ? 0 : Math.sin(t * 0.7 + side) * 0.08;
      targetR = legSpec.reach * 0.88;
      targetDy = -spec.hipY * 0.68 + hold;
      yawDelta = 0.24 * side;
    }
  } else if (isEating) {
    // Embracing prey neatly with front legs I
    if (idx === 0) {
      targetR = legSpec.reach * 0.68;
      targetDy = -spec.hipY * 0.52;
      yawDelta = 0.34 * side;
    } else {
      targetR = legSpec.reach * 0.96;
      targetDy = -spec.hipY * 0.88;
    }
  } else if (isWalking || isDashing) {
    // True alternating tetrapod gait with smooth swing arc & planted stance phase!
    const phase = computeTetrapodPhase(beh.gaitPhase, side, idx);
    const swingSin = reduced ? 0 : Math.sin(phase);
    const swingCos = reduced ? 0 : Math.cos(phase);
    const isSwing = swingCos > 0;
    const liftHeight = isSwing ? swingCos * (isDashing ? 0.26 : 0.19) : 0;
    const strideArc = isDashing ? 0.34 : 0.26;
    yawDelta = swingSin * strideArc * side;
    targetR = legSpec.reach * (0.94 + (isSwing ? 0.12 * swingCos : -0.04));
    targetDy = -spec.hipY + liftHeight;
  } else if (isStretching) {
    // Relaxed well-fed stretch extending legs & arching slightly
    const ext = reduced ? 0.7 : 0.5 + 0.5 * Math.sin(beh.breathePhase * 1.8);
    targetR = legSpec.reach * (1.06 + ext * 0.12);
    targetDy = (onWeb ? -spec.hipY * 0.36 : -spec.hipY) + (idx === 0 ? ext * 0.12 : 0);
    yawDelta = (idx < 2 ? 0.18 : -0.18) * side;
  } else if (beh.idleMode === 'pluck' && idx === 0 && side === beh.groomSide) {
    // Orb-weaver / funnel-weaver sensory silk plucking!
    const pluck = reduced ? 0 : Math.max(0, Math.sin(beh.idlePhase * 7.5));
    targetR = legSpec.reach * (1.08 + pluck * 0.1);
    targetDy = -spec.hipY + pluck * 0.15;
    yawDelta = (0.14 + pluck * 0.08) * side;
  } else if (
    state.species === 'jumper' &&
    idx === 0 &&
    beh.cursorWave > 0.18 &&
    side === beh.cursorWaveSide &&
    !onWeb
  ) {
    // Curious jumping spider front-leg wave / reach toward nearby mouse cursor!
    const w = clamp(beh.cursorWave, 0, 1);
    const flutter = reduced ? 0 : Math.sin(beh.cursorWavePhase * 10.5) * 0.11 * w;
    targetR = legSpec.reach * (0.94 + w * 0.14);
    targetDy = -spec.hipY * (1 - w * 0.85) + 0.26 * w + flutter;
    yawDelta = (0.26 + w * 0.18 + flutter * 0.6) * side;
  } else {
    // Subtle living idle weight shift + wider X-stance when gripping orb web
    const breath = reduced ? 0 : Math.sin(beh.breathePhase + idx * 0.6) * 0.014;
    targetR = legSpec.reach * (onWeb ? 1.08 : 1.0) + breath;
    targetDy = onWeb ? -spec.hipY * 0.42 : -spec.hipY;
    if (onWeb) {
      yawDelta = (idx < 2 ? 0.22 : -0.22) * side;
    }
  }

  const ik = solveArachnidLegIK(targetR, targetDy, legSpec.femur, legSpec.tibia, legSpec.tarsus);
  return {
    yawDelta,
    femurPitch: ik.femurPitch,
    kneeBend: ik.kneeBend,
    ankleBend: ik.ankleBend
  };
}

function wrapAngleRad(a) {
  let r = a;
  while (r > Math.PI) r -= Math.PI * 2;
  while (r < -Math.PI) r += Math.PI * 2;
  return r;
}

/**
 * Creates persistent world-space procedural foot-planting & terrain-adaptation state
 * for all 8 arachnid legs (2 alternating tetrapod gait groups).
 */
export function createFootStepperState() {
  const feet = [];
  for (const side of [-1, 1]) {
    for (let idx = 0; idx < 4; idx++) {
      const group = (side > 0 ? idx % 2 === 0 : idx % 2 === 1) ? 0 : 1;
      feet.push({
        side,
        idx,
        group,
        worldX: 0,
        worldY: 0,
        worldZ: 0,
        startX: 0,
        startY: 0,
        startZ: 0,
        targetX: 0,
        targetY: 0,
        targetZ: 0,
        stepProgress: 1,
        stepDuration: 0.16,
        peakClearance: 0.18
      });
    }
  }
  return {
    initialized: false,
    species: null,
    feet,
    prevX: 0,
    prevZ: 0,
    velX: 0,
    velZ: 0,
    bodyPitch: 0,
    bodyRoll: 0,
    bodyLiftOffset: 0
  };
}

/**
 * Projects a leg's ideal rest foothold into world space (including predictive
 * velocity lead so steps land cleanly ahead of motion) and samples real surface height.
 */
export function computeIdealFootholdWorld(
  legSpec,
  side,
  bodyPos,
  bodyYaw,
  visualScale,
  velX,
  velZ,
  surfaceHeightFn,
  leadSec = 0.13,
  reachMul = 1.0
) {
  const baseYaw = side > 0 ? -Math.PI / 2 + legSpec.yaw : Math.PI / 2 - legSpec.yaw;
  // Local foot coordinates in unscaled spider body space
  const r = legSpec.reach * reachMul + 0.04;
  const lx = (legSpec.x + Math.cos(baseYaw) * r) * visualScale;
  const lz = (side * legSpec.z - Math.sin(baseYaw) * r) * visualScale;

  // Rotate body-local XZ by Three.js Ry(bodyYaw): x' = x*cos + z*sin, z' = -x*sin + z*cos
  const cy = Math.cos(bodyYaw);
  const sy = Math.sin(bodyYaw);
  const rawLeadX = velX * leadSec;
  const rawLeadZ = velZ * leadSec;
  const leadMag = Math.hypot(rawLeadX, rawLeadZ);
  const maxLead = legSpec.reach * visualScale * 0.42;
  const leadScale = leadMag > maxLead && leadMag > 1e-5 ? maxLead / leadMag : 1;

  const worldX = bodyPos.x + (lx * cy + lz * sy) + rawLeadX * leadScale;
  const worldZ = bodyPos.z + (-lx * sy + lz * cy) + rawLeadZ * leadScale;
  const worldY = surfaceHeightFn(worldX, worldZ);
  return {x: worldX, y: worldY, z: worldZ};
}

/**
 * Advances world-space procedural foot-planting across uneven surfaces:
 * - Planted feet stay locked to world terrain coordinates (zero skating!)
 * - Alternating tetrapod stability interlock guarantees >= 4 feet grounded at all times
 * - Stepping legs arc smoothly over intermediate bumps/pebbles using obstacle-aware clearance
 * - Fits spider body pitch, roll, and vertical suspension to the real plane of all 8 feet
 */
export function stepProceduralFeet(stepper, params, dtSec) {
  const dt = clamp(Number.isFinite(dtSec) ? dtSec : 0.016, 0.001, 0.085);
  const {
    species = 'jumper',
    bodyPos = {x: 0, y: 0, z: 0},
    bodyYaw = 0,
    visualScale = 1,
    onWeb = false,
    airborne = false,
    isSleeping = false,
    isHiding = false,
    isCrouching = false,
    isDashing = false,
    reduced = false,
    surfaceHeightFn = () => 0,
    clampFootFn = null
  } = params;

  const spec = getLegSpecs(species);
  const reachMul = isSleeping ? 0.56 : isHiding ? 0.64 : isCrouching ? 0.96 : 1.0;
  const sanitizeFoot = (pt) => (typeof clampFootFn === 'function' ? clampFootFn(pt.x, pt.y, pt.z) : pt);

  // Detect species switch or large teleport -> snap all 8 feet cleanly onto local surface
  const jumpDist = stepper.initialized
    ? Math.hypot(bodyPos.x - stepper.prevX, bodyPos.z - stepper.prevZ)
    : 99;
  const shouldReset = !stepper.initialized || stepper.species !== species || jumpDist > 2.2;

  if (shouldReset) {
    stepper.initialized = true;
    stepper.species = species;
    stepper.prevX = bodyPos.x;
    stepper.prevZ = bodyPos.z;
    stepper.velX = 0;
    stepper.velZ = 0;
    for (let i = 0; i < stepper.feet.length; i++) {
      const f = stepper.feet[i];
      const ideal = sanitizeFoot(computeIdealFootholdWorld(
        spec.hips[f.idx], f.side, bodyPos, bodyYaw, visualScale, 0, 0, surfaceHeightFn, 0, reachMul
      ));
      f.worldX = f.startX = f.targetX = ideal.x;
      f.worldY = f.startY = f.targetY = ideal.y;
      f.worldZ = f.startZ = f.targetZ = ideal.z;
      f.stepProgress = 1;
    }
  } else {
    const instVx = (bodyPos.x - stepper.prevX) / dt;
    const instVz = (bodyPos.z - stepper.prevZ) / dt;
    const vDamp = 1 - Math.exp(-16 * dt);
    stepper.velX += (instVx - stepper.velX) * vDamp;
    stepper.velZ += (instVz - stepper.velZ) * vDamp;
    stepper.prevX = bodyPos.x;
    stepper.prevZ = bodyPos.z;
  }

  const speed = Math.hypot(stepper.velX, stepper.velZ);

  // When on vertical orb web or leaping mid-air, keep stepper synced softly to ground beneath & flatten tilt
  if (onWeb || airborne) {
    const flatDamp = reduced ? 1 : 1 - Math.exp(-10 * dt);
    stepper.bodyPitch += (0 - stepper.bodyPitch) * flatDamp;
    stepper.bodyRoll += (0 - stepper.bodyRoll) * flatDamp;
    stepper.bodyLiftOffset += (0 - stepper.bodyLiftOffset) * flatDamp;
    for (let i = 0; i < stepper.feet.length; i++) {
      const f = stepper.feet[i];
      const ideal = sanitizeFoot(computeIdealFootholdWorld(
        spec.hips[f.idx], f.side, bodyPos, bodyYaw, visualScale, stepper.velX, stepper.velZ, surfaceHeightFn, 0.08, reachMul
      ));
      f.worldX = f.startX = f.targetX = ideal.x;
      f.worldY = f.startY = f.targetY = ideal.y;
      f.worldZ = f.startZ = f.targetZ = ideal.z;
      f.stepProgress = 1;
    }
    return stepper;
  }

  // Count active stepping legs per tetrapod group so opposite groups alternate organically
  let activeGroup0 = 0;
  let activeGroup1 = 0;
  for (let i = 0; i < stepper.feet.length; i++) {
    if (stepper.feet[i].stepProgress < 1) {
      if (stepper.feet[i].group === 0) activeGroup0++;
      else activeGroup1++;
    }
  }

  const leadSec = isDashing ? 0.12 : speed > 0.18 ? 0.14 : 0;

  for (let i = 0; i < stepper.feet.length; i++) {
    const f = stepper.feet[i];
    const legSpec = spec.hips[f.idx];
    const ideal = sanitizeFoot(computeIdealFootholdWorld(
      legSpec, f.side, bodyPos, bodyYaw, visualScale, stepper.velX, stepper.velZ, surfaceHeightFn, leadSec, reachMul
    ));

    if (reduced) {
      // Under prefers-reduced-motion: conform every foot quietly to exact uneven terrain without swing animation
      f.worldX = f.targetX = ideal.x;
      f.worldY = f.targetY = ideal.y;
      f.worldZ = f.targetZ = ideal.z;
      f.stepProgress = 1;
      continue;
    }

    if (f.stepProgress < 1) {
      // Continuously refine landing target slightly if spider accelerates/turns mid-step
      f.targetX = ideal.x;
      f.targetZ = ideal.z;
      f.targetY = ideal.y;

      f.stepProgress = Math.min(1, f.stepProgress + dt / f.stepDuration);
      const t = f.stepProgress;
      const hEase = t * t * (3 - 2 * t);
      f.worldX = f.startX + (f.targetX - f.startX) * hEase;
      f.worldZ = f.startZ + (f.targetZ - f.startZ) * hEase;
      const baseY = f.startY + (f.targetY - f.startY) * hEase;
      const arcLift = Math.max(0.14 * visualScale, f.peakClearance - baseY);
      const safeArc = sanitizeFoot({x: f.worldX, y: baseY + Math.sin(t * Math.PI) * arcLift, z: f.worldZ});
      f.worldX = safeArc.x;
      f.worldY = safeArc.y;
      f.worldZ = safeArc.z;
    } else {
      // Foot is planted: keep world XZ locked on the moss/pebble and evaluate step error!
      const clampedPlanted = sanitizeFoot({x: f.worldX, y: surfaceHeightAtSafe(surfaceHeightFn, f.worldX, f.worldZ), z: f.worldZ});
      f.worldX = clampedPlanted.x;
      f.worldY = clampedPlanted.y;
      f.worldZ = clampedPlanted.z;
      const errXZ = Math.hypot(ideal.x - f.worldX, ideal.z - f.worldZ);
      const baseTrigger = legSpec.reach * visualScale * (isDashing ? 0.24 : 0.30);
      // When spider stops after walking, settle slightly out-of-position feet cleanly
      const settleTrigger = speed < 0.08 ? legSpec.reach * visualScale * 0.17 : baseTrigger;
      const oppActive = f.group === 0 ? activeGroup1 : activeGroup0;
      const emergencyOverstretch = errXZ > legSpec.reach * visualScale * 0.62;

      if ((errXZ > settleTrigger && oppActive === 0) || emergencyOverstretch) {
        f.startX = f.worldX;
        f.startY = f.worldY;
        f.startZ = f.worldZ;
        f.targetX = ideal.x;
        f.targetY = ideal.y;
        f.targetZ = ideal.z;
        f.stepProgress = 0;
        f.stepDuration = clamp(
          isDashing ? 0.095 : 0.185 - speed * 0.022 + f.idx * 0.008,
          0.09,
          0.21
        );
        // Sample midpoint height so stepping legs lift cleanly OVER intermediate pebbles/cushions!
        const midY = surfaceHeightFn((f.startX + f.targetX) * 0.5, (f.startZ + f.targetZ) * 0.5);
        const stepBumpLift = (isDashing ? 0.24 : 0.18) * visualScale;
        f.peakClearance = Math.max(f.startY, f.targetY, midY) + stepBumpLift;
        if (f.group === 0) activeGroup0++;
        else activeGroup1++;
      }
    }
  }

  // Fit terrain-conforming body suspension plane (average foot height, front/rear pitch, left/right roll)
  const cy = Math.cos(bodyYaw);
  const sy = Math.sin(bodyYaw);
  let sumY = 0;
  let frontY = 0;
  let rearY = 0;
  let rightY = 0;
  let leftY = 0;
  let frontSpan = 0;
  let sideSpan = 0;

  for (let i = 0; i < stepper.feet.length; i++) {
    const f = stepper.feet[i];
    // Use ground-projected foothold height (targetY while stepping) so body stays steady instead of bobbing with each swing!
    const groundY = f.stepProgress < 1 ? f.startY + (f.targetY - f.startY) * f.stepProgress : f.worldY;
    sumY += groundY;
    const rx = f.worldX - bodyPos.x;
    const rz = f.worldZ - bodyPos.z;
    // Transform into spider-local XZ (inverse Ry(bodyYaw))
    const localX = rx * cy - rz * sy;
    const localZ = rx * sy + rz * cy;
    if (f.idx < 2) {
      frontY += groundY;
      frontSpan += Math.abs(localX);
    } else {
      rearY += groundY;
      frontSpan += Math.abs(localX);
    }
    if (f.side > 0) {
      rightY += groundY;
      sideSpan += Math.abs(localZ);
    } else {
      leftY += groundY;
      sideSpan += Math.abs(localZ);
    }
  }

  const avgFootY = sumY / 8;
  const spanX = Math.max(0.55, frontSpan / 4);
  const spanZ = Math.max(0.55, sideSpan / 4);
  const targetLift = clamp(avgFootY - bodyPos.y, -0.26, 0.36);
  // In spider-local coords: +X = anterior, +Y = up, +Z = right.
  // Positive rotation.z lifts +X (front higher than rear); positive rotation.x lowers +Z (right lower than left -> roll right!).
  const targetPitch = clamp(Math.atan2((frontY - rearY) / 4, spanX), -0.44, 0.44);
  const targetRoll = clamp(Math.atan2((leftY - rightY) / 4, spanZ), -0.38, 0.38);

  const bodyDamp = reduced ? 1 : 1 - Math.exp(-11 * dt);
  stepper.bodyLiftOffset += (targetLift - stepper.bodyLiftOffset) * bodyDamp;
  stepper.bodyPitch += (targetPitch - stepper.bodyPitch) * bodyDamp;
  stepper.bodyRoll += (targetRoll - stepper.bodyRoll) * bodyDamp;

  return stepper;
}

function surfaceHeightAtSafe(fn, x, z) {
  const y = fn(x, z);
  return Number.isFinite(y) ? y : 0;
}

/**
 * Converts a 3D world-space foot position into spider hip-local 3-joint IK angles
 * (yawDelta, femurPitch, kneeBend, ankleBend), accounting for body yaw, pitch, roll,
 * vertical terrain suspension, and growth scale.
 */
export function solveWorldFootToLegPose(
  spec,
  legSpec,
  side,
  footWorld,
  bodyPos,
  bodyYaw,
  bodyPitch,
  bodyRoll,
  bodyLiftOffset,
  visualScale
) {
  const invScale = 1 / Math.max(0.25, visualScale);
  // 1. Offset from bodyGroup origin in world space
  let x = (footWorld.x - bodyPos.x) * invScale;
  let y = (footWorld.y - (bodyPos.y + bodyLiftOffset)) * invScale;
  let z = (footWorld.z - bodyPos.z) * invScale;

  // 2. Inverse bodyGroup rotation for YXZ Euler (M = Ry(yaw) * Rx(roll) * Rz(pitch)
  //    -> M^-1 = Rz(-pitch) * Rx(-roll) * Ry(-yaw))
  //    a) Undo Ry(bodyYaw)
  const cy = Math.cos(-bodyYaw);
  const sy = Math.sin(-bodyYaw);
  const x1 = x * cy + z * sy;
  const z1 = -x * sy + z * cy;
  x = x1;
  z = z1;

  //    b) Undo Rx(bodyRoll)
  const cr = Math.cos(-bodyRoll);
  const sr = Math.sin(-bodyRoll);
  const y2 = y * cr - z * sr;
  const z2 = y * sr + z * cr;
  y = y2;
  z = z2;

  //    c) Undo Rz(bodyPitch)
  const cp = Math.cos(-bodyPitch);
  const sp = Math.sin(-bodyPitch);
  const x3 = x * cp - y * sp;
  const y3 = x * sp + y * cp;
  x = x3;
  y = y3;

  // 3. Vector from hip socket to foot tip in spider-local coordinates
  const dx = x - legSpec.x;
  const dy = y - spec.hipY;
  const dz = z - side * legSpec.z;

  const baseYaw = side > 0 ? -Math.PI / 2 + legSpec.yaw : Math.PI / 2 - legSpec.yaw;
  const desiredYaw = Math.atan2(-dz, dx);
  const yawDelta = clamp(wrapAngleRad(desiredYaw - baseYaw), -0.68, 0.68);

  // Subtract coxa-to-femur pivot offset (0.04 in spider-models.mjs)
  const radial = Math.max(0.14, Math.hypot(dx, dz) - 0.04);
  const ik = solveArachnidLegIK(radial, dy, legSpec.femur, legSpec.tibia, legSpec.tarsus);
  return {
    yawDelta,
    femurPitch: ik.femurPitch,
    kneeBend: ik.kneeBend,
    ankleBend: ik.ankleBend
  };
}

