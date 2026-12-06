import {clamp} from './catalog.mjs';

export const MOLT_ANIM_DURATION = 5.4; // seconds for full split -> emerge -> harden sequence
export const MOLT_DUST_COUNT = 54;

function makeSeededRand(seed = 5077) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * Pure choreography curve for spider ecdysis (molting):
 *  - 0.00..0.18 ('split'):  pre-molt crouch, tremor, carapace seam opens
 *  - 0.18..0.58 ('emerge'): old exoskeleton slides backward & lifts lid; spider emerges
 *                           temporarily translucent & pale opalescent while expanding in size
 *  - 0.58..1.00 ('harden'): new cuticle hardens back to full opacity & rich mature color
 *                           while the shed exoskeleton rests behind the spider
 */
export function evaluateMoltAnimation(progress, preScale = 1.0, postScale = 1.08, reduced = false) {
  const p = clamp(Number.isFinite(progress) ? progress : 0, 0, 1);
  if (p >= 1) {
    return {
      phase: 'done',
      separation: 1,
      lidLift: 0.42,
      shellOpacity: 0.80,
      spiderOpacity: 1,
      teneralColorMix: 0,
      emissiveBoost: 0,
      visualScale: postScale,
      crouch: 0,
      shiver: 0,
      dustIntensity: 0,
      sheen: 0
    };
  }

  let phase = 'split';
  let separation = 0;
  let lidLift = 0;
  let shellOpacity = 0;
  let spiderOpacity = 1;
  let teneralColorMix = 0;
  let emissiveBoost = 0;
  let visualScale = preScale;
  let crouch = 0;
  let shiver = 0;
  let dustIntensity = 0;
  let sheen = 0;

  if (p < 0.18) {
    phase = 'split';
    const t = p / 0.18;
    const smooth = t * t * (3 - 2 * t);
    separation = smooth * 0.08;
    lidLift = smooth * 0.16;
    shellOpacity = smooth * 0.72;
    spiderOpacity = 1 - smooth * 0.12;
    teneralColorMix = smooth * 0.30;
    emissiveBoost = smooth * 0.16;
    visualScale = preScale * (1 + Math.sin(t * Math.PI) * 0.028);
    crouch = -0.095 * Math.sin(t * Math.PI);
    shiver = reduced ? 0 : Math.sin(t * Math.PI * 10) * 0.042;
    dustIntensity = smooth * 0.45;
    sheen = smooth * 0.35;
  } else if (p < 0.58) {
    phase = 'emerge';
    const t = (p - 0.18) / 0.40;
    const easeOut = 1 - Math.pow(1 - t, 3);
    const bell = Math.sin(t * Math.PI);
    separation = 0.08 + easeOut * 0.92;
    lidLift = 0.16 + easeOut * 0.28;
    shellOpacity = 0.72 + easeOut * 0.14;
    // Continuous C0 peak teneral translucency & pale opalescent color shift (0.88 -> 0.54 -> 0.74)
    const peak = Math.sin(Math.pow(t, 0.82) * Math.PI);
    const endSlope = t * t * (3 - 2 * t);
    spiderOpacity = clamp(0.88 - endSlope * 0.14 - peak * 0.28, 0.54, 1);
    teneralColorMix = clamp(0.30 + endSlope * 0.14 + peak * 0.48, 0, 0.88);
    emissiveBoost = 0.16 + endSlope * 0.06 + peak * 0.28;
    const overshoot = reduced ? 0 : bell * 0.036;
    visualScale = preScale + (postScale - preScale) * easeOut + overshoot;
    crouch = -0.04 * (1 - easeOut);
    shiver = reduced ? 0 : (1 - t) * Math.sin(t * Math.PI * 8) * 0.022;
    dustIntensity = 0.55 + bell * 0.45;
    sheen = 0.35 + bell * 0.65;
  } else {
    phase = 'harden';
    const t = (p - 0.58) / 0.42;
    const smooth = t * t * (3 - 2 * t);
    separation = 1;
    lidLift = 0.44 - smooth * 0.02;
    shellOpacity = 0.86 - smooth * 0.06;
    // Cuticle smoothly hardens back to opaque mature coloration (0.74 -> 1.00)
    spiderOpacity = clamp(0.74 + smooth * 0.26, 0.54, 1);
    teneralColorMix = clamp(0.44 * (1 - smooth), 0, 1);
    emissiveBoost = 0.22 * (1 - smooth);
    visualScale = postScale;
    crouch = 0;
    shiver = 0;
    dustIntensity = Math.max(0, 0.45 * (1 - smooth));
    sheen = 0.35 * (1 - smooth);
  }

  return {
    phase,
    separation: Number(separation.toFixed(4)),
    lidLift: Number(lidLift.toFixed(4)),
    shellOpacity: Number(shellOpacity.toFixed(4)),
    spiderOpacity: Number(spiderOpacity.toFixed(4)),
    teneralColorMix: Number(teneralColorMix.toFixed(4)),
    emissiveBoost: Number(emissiveBoost.toFixed(4)),
    visualScale: Number(visualScale.toFixed(4)),
    crouch: Number(crouch.toFixed(4)),
    shiver: Number(shiver.toFixed(4)),
    dustIntensity: Number(dustIntensity.toFixed(4)),
    sheen: Number(sheen.toFixed(4))
  };
}

/**
 * Zero-allocation dust & pale chitin-flake particle pool for the molting animation.
 */
export function createMoltDustSystem(count = MOLT_DUST_COUNT) {
  const particles = [];
  for (let i = 0; i < count; i++) {
    particles.push({
      active: false,
      x: 0,
      y: 0,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      age: 0,
      life: 1,
      baseScale: 0.04,
      scale: 0,
      opacity: 0,
      rot: 0,
      vRot: 0,
      kind: i % 3 === 0 ? 'flake' : 'dust',
      swirlSeed: i * 1.618
    });
  }
  return {
    particles,
    activeCount: 0,
    seedCounter: 1
  };
}

/**
 * Spawns a burst of floating dust & tiny pale chitin flakes around the molting spider.
 */
export function spawnMoltDustBurst(sys, origin, yaw = 0, scale = 1.0, burstCount = 32) {
  if (!sys || !origin) return 0;
  const rand = makeSeededRand(5077 + sys.seedCounter * 97);
  sys.seedCounter++;

  const backX = -Math.cos(yaw);
  const backZ = Math.sin(yaw);
  let spawned = 0;

  for (let i = 0; i < sys.particles.length && spawned < burstCount; i++) {
    const p = sys.particles[i];
    if (p.active) continue;

    const ang = rand() * Math.PI * 2;
    const rad = (0.16 + rand() * 0.62) * scale;
    const isFlake = p.kind === 'flake';

    p.active = true;
    p.x = origin.x + Math.cos(ang) * rad + backX * (rand() * 0.25 * scale);
    p.y = origin.y + (0.14 + rand() * 0.44) * scale;
    p.z = origin.z + Math.sin(ang) * rad + backZ * (rand() * 0.25 * scale);

    const outSpeed = (isFlake ? 0.42 : 0.28) + rand() * 0.46;
    p.vx = Math.cos(ang) * outSpeed + backX * (0.18 + rand() * 0.24);
    p.vy = (isFlake ? 0.55 : 0.42) + rand() * 0.62;
    p.vz = Math.sin(ang) * outSpeed + backZ * (0.18 + rand() * 0.24);

    p.age = 0;
    p.life = (isFlake ? 1.9 : 2.5) + rand() * 1.6;
    p.baseScale = (isFlake ? 0.028 + rand() * 0.024 : 0.016 + rand() * 0.018) * clamp(scale, 0.78, 1.35);
    p.scale = p.baseScale * 0.2;
    p.opacity = 0;
    p.rot = rand() * Math.PI * 2;
    p.vRot = (rand() - 0.5) * 3.8;
    spawned++;
  }
  sys.activeCount = sys.particles.reduce((acc, item) => acc + (item.active ? 1 : 0), 0);
  return spawned;
}

/**
 * Advances dust & chitin-flake physics smoothly without allocations.
 */
export function stepMoltDust(sys, dtSec, reduced = false) {
  if (!sys) return 0;
  const dt = clamp(Number.isFinite(dtSec) ? dtSec : 0.016, 0.001, 0.1);
  let active = 0;

  for (let i = 0; i < sys.particles.length; i++) {
    const p = sys.particles[i];
    if (!p.active) continue;
    p.age += dt;
    if (p.age >= p.life) {
      p.active = false;
      p.scale = 0;
      p.opacity = 0;
      continue;
    }
    const t = p.age / p.life;
    const motionMul = reduced ? 0.35 : 1.0;

    // Air drag + gentle upward dust buoyancy vs soft flake flutter/gravity
    const drag = Math.exp(-1.45 * dt);
    p.vx *= drag;
    p.vz *= drag;
    const grav = p.kind === 'flake' ? -0.46 : -0.10;
    p.vy = p.vy * Math.exp(-0.9 * dt) + grav * dt;

    const swirl = reduced ? 0 : Math.sin(p.age * 3.2 + p.swirlSeed) * 0.18;
    p.x += (p.vx + swirl) * dt * motionMul;
    p.y = Math.max(0.06, p.y + p.vy * dt * motionMul);
    p.z += (p.vz + (reduced ? 0 : Math.cos(p.age * 2.8 + p.swirlSeed) * 0.14)) * dt * motionMul;
    p.rot += p.vRot * dt * motionMul;

    // Smooth fade-in then long feathery dissipate
    const fadeIn = clamp(t / 0.12, 0, 1);
    const fadeOut = clamp((1 - t) / 0.45, 0, 1);
    p.opacity = fadeIn * fadeOut * (p.kind === 'flake' ? 0.88 : 0.72);
    p.scale = p.baseScale * (0.45 + fadeIn * 0.55) * (0.65 + fadeOut * 0.35);
    active++;
  }

  sys.activeCount = active;
  return active;
}
