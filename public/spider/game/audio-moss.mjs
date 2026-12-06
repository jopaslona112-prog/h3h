import {clamp} from './catalog.mjs';

export const MOSS_BIOME_TONES = Object.freeze({
  moss: Object.freeze({bandHz: 2050, q: 1.55, grit: 1.0}),
  amber: Object.freeze({bandHz: 2680, q: 1.85, grit: 1.16}),
  moon: Object.freeze({bandHz: 1840, q: 1.45, grit: 0.92})
});

/**
 * Pure acoustic mapping from spider movement & behavioral state to barely-audible
 * moss rustling parameters that intensify smoothly with spider activity.
 */
export function computeMossRustleProfile(input = {}) {
  const speed = Number.isFinite(input.speedPxPerSec) ? Math.max(0, input.speedPxPerSec) : 0;
  const species = typeof input.species === 'string' ? input.species : 'jumper';
  const biome = MOSS_BIOME_TONES[input.biome] ? input.biome : 'moss';
  const mode = input.mode || 'awake';
  const clip = input.clip || 'idle';
  const foodPhase = input.foodPhase || null;
  const moodState = input.moodState || 'calm';
  const scale = Number.isFinite(input.scale) ? clamp(input.scale, 0.55, 1.5) : 0.72;
  const jump = Number.isFinite(input.jump) ? Math.max(0, input.jump) : 0;
  const hiding = Boolean(input.hiding);
  const onWeb = Boolean(input.onWeb) || (species === 'weaver' && Number.isFinite(input.y) && input.y < 485);
  const x = Number.isFinite(input.x) ? clamp(input.x, 0, 1152) : 576;

  // Completely silent while sleeping, tucked away stationary in shelter, or airborne mid-jump
  if (mode === 'sleeping' || clip === 'sleep') {
    return makeSilentProfile('rest', biome, x);
  }
  if (hiding && speed < 8) {
    return makeSilentProfile('rest', biome, x);
  }
  if (jump > 8 && clip === 'jump') {
    return makeSilentProfile('air', biome, x);
  }

  // Normalize horizontal locomotion speed (typical calm walk ~95-115 px/s, joyful ~148 px/s, dash ~210+ px/s)
  const speedNorm = clamp(speed / 220, 0, 1);

  // Behavioral activity impulse (stalking, dashing, dragging, joyful foot-taps, startled shuffle, eating)
  let actionBoost = 0;
  if (foodPhase === 'dash' || foodPhase === 'pounce') {
    actionBoost = 0.72;
  } else if (foodPhase === 'drag' || foodPhase === 'wrap') {
    actionBoost = 0.46;
  } else if (foodPhase === 'roam' && speed > 25) {
    actionBoost = 0.34;
  } else if (foodPhase === 'crouch' || foodPhase === 'alert') {
    actionBoost = 0.16;
  } else if (foodPhase === 'eat') {
    actionBoost = 0.14;
  } else if (clip === 'joy') {
    actionBoost = 0.38;
  } else if (clip === 'hit') {
    actionBoost = 0.32;
  } else if (clip === 'jump') {
    actionBoost = 0.54;
  }

  const moodMul = moodState === 'joyful' ? 1.18 : moodState === 'shy' ? 0.78 : 1.0;
  const rawActivity = clamp((speedNorm * 0.82 + actionBoost * 0.68) * moodMul, 0, 1);

  const isMoving = speed >= 10 || actionBoost >= 0.14;
  if (!isMoving || rawActivity < 0.04) {
    return makeSilentProfile(onWeb ? 'silk' : 'moss', biome, x);
  }

  const surface = onWeb ? 'silk' : 'moss';
  const tone = MOSS_BIOME_TONES[biome];
  const sizeWeight = clamp((scale - 0.58) / 0.75, 0, 1);

  // Keep calm wandering genuinely whisper-quiet (~0.005..0.014) and scale clearly when active (~0.022..0.046)
  const surfaceGainMul = onWeb ? 0.58 : 1.0;
  const bedGain = Number(
    clamp((0.0028 + Math.pow(rawActivity, 1.25) * 0.023) * surfaceGainMul * (0.9 + sizeWeight * 0.22), 0, 0.032).toFixed(4)
  );
  const stepGain = Number(
    clamp((0.0045 + Math.pow(rawActivity, 1.12) * 0.036) * surfaceGainMul * (0.88 + sizeWeight * 0.26), 0, 0.048).toFixed(4)
  );

  // Filter center frequency shifts subtly brighter when moving briskly and slightly deeper for larger molted spiders
  const baseHz = onWeb ? 3350 : tone.bandHz;
  const bandpassHz = Math.round(clamp(baseHz * (0.88 + rawActivity * 0.28) * (1.06 - sizeWeight * 0.16), 1200, 4400));
  const filterQ = Number((onWeb ? 2.4 : tone.q).toFixed(2));

  // Micro-step cadence matches tetrapod leg tempo (calm stroll ~2.6-4.2 Hz -> brisk dash ~7.5-9.8 Hz)
  const stepRateHz = Number(clamp(2.4 + rawActivity * 7.2, 2.2, 10.0).toFixed(2));
  const stepDurationMs = Math.round(clamp(54 - rawActivity * 20, 28, 56));
  const pan = Number(clamp(((x / 1152) - 0.5) * 0.76, -0.38, 0.38).toFixed(3));

  const tier = rawActivity >= 0.62 ? 'burst' : rawActivity >= 0.26 ? 'active' : 'whisper';

  return {
    active: true,
    surface,
    biome,
    tier,
    activityLevel: Number(rawActivity.toFixed(4)),
    bedGain,
    stepGain,
    bandpassHz,
    filterQ,
    stepRateHz,
    stepDurationMs,
    pan,
    sizeWeight: Number(sizeWeight.toFixed(3))
  };
}

function makeSilentProfile(surface, biome, x) {
  const tone = MOSS_BIOME_TONES[biome] || MOSS_BIOME_TONES.moss;
  return {
    active: false,
    surface,
    biome,
    tier: 'silent',
    activityLevel: 0,
    bedGain: 0,
    stepGain: 0,
    bandpassHz: surface === 'silk' ? 3350 : tone.bandHz,
    filterQ: surface === 'silk' ? 2.4 : tone.q,
    stepRateHz: 0,
    stepDurationMs: 42,
    pan: Number(clamp(((x / 1152) - 0.5) * 0.76, -0.38, 0.38).toFixed(3)),
    sizeWeight: 0.2
  };
}

function buildOrganicMossNoiseBuffer(ctx) {
  const sampleRate = Number.isFinite(ctx.sampleRate) && ctx.sampleRate > 0 ? ctx.sampleRate : 44100;
  const length = Math.max(4096, Math.round(sampleRate * 2.2));
  const buffer = ctx.createBuffer(1, length, sampleRate);
  const data = buffer.getChannelData(0);

  // Deterministic pseudo-random organic pink/textured noise so damp moss feels fibrous rather than harsh white hiss
  let seed = 0x51a7c3d1;
  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  let last = 0;
  for (let i = 0; i < length; i++) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const white = (seed / 2147483648) - 1;
    // Soft 3-pole pinking + subtle high-frequency dry-fiber micro-crackles
    b0 = 0.996 * b0 + white * 0.055;
    b1 = 0.965 * b1 + white * 0.11;
    b2 = 0.78 * b2 + white * 0.24;
    const fiber = (white - last) * 0.18;
    last = white;
    // Smooth loop edge crossfade over final 256 samples to eliminate seam clicks
    const edge = i < 256 ? i / 256 : i > length - 256 ? (length - i) / 256 : 1;
    data[i] = clamp((b0 + b1 + b2 + fiber) * 0.72 * edge, -1, 1);
  }
  return buffer;
}

/**
 * Procedural Web Audio moss-rustling sound engine:
 *  - Continuous filtered moss-bed friction layer modulated by activity level
 *  - Rhythmic micro-step noise grains synced to spider locomotion pace
 *  - Tactile landing scuff burst when returning to moss from a jump/pounce
 *  - Subtle stereo panning tracking the spider's horizontal position
 * Fully respects mute toggle, tab visibility, browser autoplay policy, and clean disposal.
 */
export function createMossAudioEngine(getOrCreateContext) {
  let ctx = null;
  let noiseBuffer = null;
  let bedSource = null;
  let bedHighpass = null;
  let bedBandpass = null;
  let bedPanner = null;
  let bedGainNode = null;
  let disposed = false;

  let enabled = false;
  let hidden = false;
  let profile = computeMossRustleProfile({});
  let stepAccumulator = 0;
  let stepCount = 0;
  let stepSeq = 0;
  let prevJump = 0;
  let lastScuffMs = 0;

  function ensureGraph() {
    if (disposed || bedSource) return Boolean(bedSource);
    ctx = typeof getOrCreateContext === 'function' ? getOrCreateContext() : null;
    if (!ctx || typeof ctx.createBuffer !== 'function' || typeof ctx.createBufferSource !== 'function') {
      return false;
    }

    try {
      const now = ctx.currentTime;
      noiseBuffer = buildOrganicMossNoiseBuffer(ctx);

      bedSource = ctx.createBufferSource();
      bedSource.buffer = noiseBuffer;
      bedSource.loop = true;

      bedHighpass = ctx.createBiquadFilter();
      bedHighpass.type = 'highpass';
      bedHighpass.frequency.setValueAtTime(420, now);

      bedBandpass = ctx.createBiquadFilter();
      bedBandpass.type = 'bandpass';
      bedBandpass.frequency.setValueAtTime(profile.bandpassHz, now);
      bedBandpass.Q.setValueAtTime(profile.filterQ, now);

      bedGainNode = ctx.createGain();
      bedGainNode.gain.setValueAtTime(0.0001, now);

      bedSource.connect(bedHighpass);
      bedHighpass.connect(bedBandpass);
      if (typeof ctx.createStereoPanner === 'function') {
        bedPanner = ctx.createStereoPanner();
        bedPanner.pan.setValueAtTime(profile.pan, now);
        bedBandpass.connect(bedPanner);
        bedPanner.connect(bedGainNode);
      } else {
        bedBandpass.connect(bedGainNode);
      }
      bedGainNode.connect(ctx.destination);
      bedSource.start(now);
      return true;
    } catch {
      return false;
    }
  }

  function playRustleGrain(p, boost = 1.0, extraDurationMs = 0) {
    if (disposed || !enabled || hidden || !ctx || !noiseBuffer) return;
    if (ctx.state === 'suspended') return;
    try {
      const now = ctx.currentTime;
      const src = ctx.createBufferSource();
      src.buffer = noiseBuffer;
      src.loop = true;

      // Deterministic gentle per-step pitch & offset variation so successive steps never sound mechanical
      stepSeq = (stepSeq + 1) % 997;
      const jitter = ((stepSeq * 37) % 100) / 100; // 0..0.99
      const offset = jitter * Math.max(0.1, (noiseBuffer.duration || 2.0) - 0.15);

      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      const freq = clamp(p.bandpassHz * (0.86 + jitter * 0.30), 1050, 4800);
      bp.frequency.setValueAtTime(freq, now);
      bp.Q.setValueAtTime(p.filterQ + 0.35, now);

      const g = ctx.createGain();
      const peak = clamp(p.stepGain * boost, 0.0015, 0.062);
      const durSec = clamp((p.stepDurationMs + extraDurationMs) / 1000, 0.024, 0.11);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(peak, now + durSec * 0.24);
      g.gain.exponentialRampToValueAtTime(0.0001, now + durSec);

      src.connect(bp);
      if (typeof ctx.createStereoPanner === 'function') {
        const panner = ctx.createStereoPanner();
        panner.pan.setValueAtTime(clamp(p.pan + (jitter - 0.5) * 0.12, -0.45, 0.45), now);
        bp.connect(panner);
        panner.connect(g);
      } else {
        bp.connect(g);
      }
      g.connect(ctx.destination);

      src.start(now, offset, durSec + 0.02);
      src.stop(now + durSec + 0.025);
      stepCount++;
    } catch {}
  }

  function silenceBed() {
    if (!ctx || !bedGainNode) return;
    try {
      bedGainNode.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.09);
    } catch {}
  }

  function setConfig(next = {}) {
    if (disposed) return getState();
    if (typeof next.enabled === 'boolean') enabled = next.enabled;
    if (typeof next.hidden === 'boolean') hidden = next.hidden;
    if (!enabled || hidden) {
      stepAccumulator = 0;
      silenceBed();
    }
    return getState();
  }

  function step(dtMs, motionInput = {}, nowMs = Date.now()) {
    if (disposed) return getState();
    const dtSec = clamp((Number.isFinite(dtMs) ? dtMs : 16) / 1000, 0.004, 0.1);
    const curJump = Number.isFinite(motionInput.jump) ? Math.max(0, motionInput.jump) : 0;
    const justLanded = prevJump > 12 && curJump <= 4 && motionInput.mode !== 'sleeping';
    prevJump = curJump;

    profile = computeMossRustleProfile(motionInput);
    const shouldSound = enabled && !hidden && (profile.active || justLanded);

    if (!shouldSound) {
      stepAccumulator = 0;
      silenceBed();
      return getState();
    }

    if (!ensureGraph() || !ctx) return getState();
    try {
      if (ctx.state === 'suspended' && typeof ctx.resume === 'function') {
        ctx.resume().catch(() => {});
      }
      const now = ctx.currentTime;
      bedBandpass.frequency.setTargetAtTime(profile.bandpassHz, now, 0.12);
      bedBandpass.Q.setTargetAtTime(profile.filterQ, now, 0.14);
      bedGainNode.gain.setTargetAtTime(Math.max(0.0001, profile.bedGain), now, 0.11);
      if (bedPanner) {
        bedPanner.pan.setTargetAtTime(profile.pan, now, 0.12);
      }
    } catch {}

    // Tactile moss scuff burst right as spider touches down after a pounce or playful hop
    if (justLanded && nowMs - lastScuffMs > 220) {
      lastScuffMs = nowMs;
      const landProfile = profile.active
        ? profile
        : computeMossRustleProfile({...motionInput, speedPxPerSec: 150, jump: 0});
      playRustleGrain(landProfile, 1.38, 28);
    }

    if (profile.active && profile.stepRateHz > 0) {
      stepAccumulator += dtSec * profile.stepRateHz;
      if (stepAccumulator >= 1) {
        stepAccumulator = stepAccumulator % 1;
        playRustleGrain(profile, 1.0, 0);
      }
    }

    return getState();
  }

  function triggerScuttleBurst(motionInput = {}) {
    if (disposed || !enabled || hidden) return;
    if (!ensureGraph() || !ctx) return;
    const burstProfile = computeMossRustleProfile({
      ...motionInput,
      speedPxPerSec: Math.max(150, motionInput.speedPxPerSec || 0),
      clip: motionInput.clip || 'joy'
    });
    playRustleGrain(burstProfile, 1.25, 20);
  }

  function getState() {
    const activeNow = enabled && !hidden && profile.active;
    return {
      enabled,
      hidden,
      active: activeNow,
      mode: !enabled ? 'off' : activeNow ? profile.tier : 'silent',
      surface: profile.surface,
      activityLevel: activeNow ? profile.activityLevel : 0,
      bedGain: activeNow ? profile.bedGain : 0,
      stepGain: activeNow ? profile.stepGain : 0,
      bandpassHz: profile.bandpassHz,
      stepRateHz: activeNow ? profile.stepRateHz : 0,
      stepCount,
      contextState: ctx?.state || 'uninitialized'
    };
  }

  function dispose() {
    disposed = true;
    stepAccumulator = 0;
    try {
      bedSource?.stop();
    } catch {}
    try {
      bedSource?.disconnect();
      bedHighpass?.disconnect();
      bedBandpass?.disconnect();
      bedPanner?.disconnect();
      bedGainNode?.disconnect();
    } catch {}
    bedSource = null;
    bedHighpass = null;
    bedBandpass = null;
    bedPanner = null;
    bedGainNode = null;
    noiseBuffer = null;
  }

  return {
    setConfig,
    step,
    triggerScuttleBurst,
    getState,
    dispose
  };
}
