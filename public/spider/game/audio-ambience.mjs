import {clamp} from './catalog.mjs';

export const AMBIENCE_MODES = Object.freeze([
  Object.freeze({id: 'auto', name: 'Авто', detail: 'Листва, капли и лапки под климат'}),
  Object.freeze({id: 'foliage', name: 'Листва', detail: 'Шорохи лесной листвы и ветер'}),
  Object.freeze({id: 'rain', name: 'Дождь', detail: 'Мягкий дождь по стеклу и капли'}),
  Object.freeze({id: 'taps', name: 'Лапки', detail: 'Тишина и тонкий стук лапок'})
]);

const VALID_MODES = new Set(AMBIENCE_MODES.map((m) => m.id));

const BIOME_ACOUSTICS = Object.freeze({
  forest: Object.freeze({foliageHz: 940, foliageQ: 1.15, rainHz: 1850, foliageMul: 1.05, rainMul: 1.0}),
  moss: Object.freeze({foliageHz: 940, foliageQ: 1.15, rainHz: 1850, foliageMul: 1.05, rainMul: 1.0}),
  amber: Object.freeze({foliageHz: 1320, foliageQ: 1.45, rainHz: 2150, foliageMul: 1.15, rainMul: 0.78}),
  moon: Object.freeze({foliageHz: 780, foliageQ: 1.05, rainHz: 1620, foliageMul: 0.88, rainMul: 1.12})
});

const SUBSTRATE_TAP_TONES = Object.freeze({
  moss: Object.freeze({freqHz: 2350, q: 3.4, decayMs: 13, gainMul: 0.86}),
  bark: Object.freeze({freqHz: 2980, q: 4.8, decayMs: 10, gainMul: 1.08}),
  pebble: Object.freeze({freqHz: 3720, q: 6.2, decayMs: 8, gainMul: 1.18})
});

/**
 * Pure acoustic profile mapping vivarium atmosphere mode, biome, lighting,
 * substrate, misting, and spider motion to balanced procedural soundscape levels.
 */
export function computeAmbienceProfile(input = {}) {
  const mode = VALID_MODES.has(input.mode) ? input.mode : 'auto';
  const biomeKey = BIOME_ACOUSTICS[input.biome] ? input.biome : 'forest';
  const biome = BIOME_ACOUSTICS[biomeKey];
  const lighting = input.lighting === 'night' ? 'night' : 'day';
  const substrateKey = SUBSTRATE_TAP_TONES[input.substrate] ? input.substrate : 'moss';
  const tapTone = SUBSTRATE_TAP_TONES[substrateKey];
  const hydration = Number.isFinite(input.hydration) ? clamp(input.hydration, 0, 100) : 78;
  const mistBoost = Number.isFinite(input.mistBoost) ? clamp(input.mistBoost, 0, 1) : 0;
  const nightMul = lighting === 'night' ? 0.84 : 1.0;

  let foliageGain = 0;
  let rainGain = 0;
  let dropRateHz = 0;
  let tapGain = 0;
  let idleTapRateHz = 0;

  if (mode === 'foliage') {
    foliageGain = 0.026 * biome.foliageMul * nightMul;
    rainGain = mistBoost * 0.012;
    dropRateHz = mistBoost * 2.2;
    tapGain = 0.0085 * tapTone.gainMul;
    idleTapRateHz = 0.22;
  } else if (mode === 'rain') {
    foliageGain = 0.009 * biome.foliageMul * nightMul;
    rainGain = (0.028 + mistBoost * 0.012) * biome.rainMul * nightMul;
    dropRateHz = 2.6 + mistBoost * 2.4;
    tapGain = 0.009 * tapTone.gainMul;
    idleTapRateHz = 0.24;
  } else if (mode === 'taps') {
    foliageGain = 0.0045 * biome.foliageMul * nightMul;
    rainGain = mistBoost * 0.009;
    dropRateHz = mistBoost * 1.8;
    tapGain = 0.0155 * tapTone.gainMul;
    idleTapRateHz = 0.52;
  } else {
    // 'auto': balanced immersive vivarium — gentle forest foliage + soft humid rain drips + subtle paw taps
    const humidityRain = clamp((hydration - 48) / 52, 0.12, 1.0);
    foliageGain = 0.017 * biome.foliageMul * nightMul;
    rainGain = (0.008 + humidityRain * 0.010 + mistBoost * 0.016) * biome.rainMul * nightMul;
    dropRateHz = 0.65 + humidityRain * 1.05 + mistBoost * 2.8;
    tapGain = 0.0115 * tapTone.gainMul;
    idleTapRateHz = 0.34;
  }

  const breezeRateHz = Number((lighting === 'night' ? 0.14 : 0.21).toFixed(3));
  const foliageHz = Math.round(biome.foliageHz * (lighting === 'night' ? 0.88 : 1.0));
  const rainHz = Math.round(biome.rainHz * (lighting === 'night' ? 0.9 : 1.0));

  return {
    mode,
    biome: biomeKey,
    lighting,
    substrate: substrateKey,
    foliageGain: Number(clamp(foliageGain, 0, 0.042).toFixed(4)),
    foliageHz,
    foliageQ: biome.foliageQ,
    breezeRateHz,
    rainGain: Number(clamp(rainGain, 0, 0.046).toFixed(4)),
    rainHz,
    dropRateHz: Number(clamp(dropRateHz, 0, 6.0).toFixed(2)),
    tapGain: Number(clamp(tapGain, 0, 0.024).toFixed(4)),
    tapFreqHz: tapTone.freqHz,
    tapQ: tapTone.q,
    tapDecayMs: tapTone.decayMs,
    idleTapRateHz: Number(idleTapRateHz.toFixed(2)),
    mistBoost: Number(mistBoost.toFixed(3))
  };
}

function buildVelvetNoiseBuffer(ctx, seedInit = 0x37c91a2b, seconds = 2.8) {
  const sampleRate = Number.isFinite(ctx.sampleRate) && ctx.sampleRate > 0 ? ctx.sampleRate : 44100;
  const length = Math.max(4096, Math.round(sampleRate * seconds));
  const buffer = ctx.createBuffer(1, length, sampleRate);
  const data = buffer.getChannelData(0);

  let seed = seedInit >>> 0;
  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  for (let i = 0; i < length; i++) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const white = (seed / 2147483648) - 1;
    b0 = 0.994 * b0 + white * 0.055;
    b1 = 0.955 * b1 + white * 0.115;
    b2 = 0.72 * b2 + white * 0.18;
    const edge = i < 320 ? i / 320 : i > length - 320 ? (length - i) / 320 : 1;
    data[i] = clamp((b0 + b1 + b2) * 0.68 * edge, -1, 1);
  }
  return buffer;
}

/**
 * Procedural Web Audio atmospheric vivarium soundscape:
 *  - Breathing forest foliage rustle (LFO-swept organic canopy noise)
 *  - Soft rain on terrarium glass + stereo-scattered water droplet plinks
 *  - Barely-audible chitinous spider paw taps adapted to moss/bark/pebble substrate
 * Respects mute toggle, tab visibility, browser autoplay policy, and clean disposal.
 */
export function createAmbienceAudioEngine(getOrCreateContext) {
  let ctx = null;
  let foliageBuffer = null;
  let rainBuffer = null;

  let foliageSrc = null;
  let foliageFilter = null;
  let foliageLfo = null;
  let foliageLfoGain = null;
  let foliageGainNode = null;

  let rainSrc = null;
  let rainHp = null;
  let rainLp = null;
  let rainGainNode = null;

  let disposed = false;
  let enabled = false;
  let hidden = false;
  let config = {
    mode: 'auto',
    biome: 'forest',
    lighting: 'day',
    substrate: 'moss',
    hydration: 78
  };
  let mistBoost = 0;
  let profile = computeAmbienceProfile(config);

  let dropAccum = 0;
  let tapAccum = 0;
  let dropCount = 0;
  let tapCount = 0;
  let seq = 17;

  function nextUnit() {
    seq = (seq * 1664525 + 1013904223) >>> 0;
    return seq / 4294967296;
  }

  function ensureGraph() {
    if (disposed || foliageSrc) return Boolean(foliageSrc);
    ctx = typeof getOrCreateContext === 'function' ? getOrCreateContext() : null;
    if (!ctx || typeof ctx.createBuffer !== 'function' || typeof ctx.createBufferSource !== 'function') {
      return false;
    }
    try {
      const now = ctx.currentTime;
      foliageBuffer = buildVelvetNoiseBuffer(ctx, 0x2c83a917, 3.0);
      rainBuffer = buildVelvetNoiseBuffer(ctx, 0x91e45b3d, 2.6);

      // Foliage rustle bed with gentle canopy breeze LFO sweep
      foliageSrc = ctx.createBufferSource();
      foliageSrc.buffer = foliageBuffer;
      foliageSrc.loop = true;

      foliageFilter = ctx.createBiquadFilter();
      foliageFilter.type = 'bandpass';
      foliageFilter.frequency.setValueAtTime(profile.foliageHz, now);
      foliageFilter.Q.setValueAtTime(profile.foliageQ, now);

      foliageGainNode = ctx.createGain();
      foliageGainNode.gain.setValueAtTime(0.0001, now);

      foliageSrc.connect(foliageFilter);
      foliageFilter.connect(foliageGainNode);
      foliageGainNode.connect(ctx.destination);

      if (typeof ctx.createOscillator === 'function') {
        foliageLfo = ctx.createOscillator();
        foliageLfo.type = 'sine';
        foliageLfo.frequency.setValueAtTime(profile.breezeRateHz, now);
        foliageLfoGain = ctx.createGain();
        foliageLfoGain.gain.setValueAtTime(210, now);
        foliageLfo.connect(foliageLfoGain);
        foliageLfoGain.connect(foliageFilter.frequency);
        foliageLfo.start(now);
      }
      foliageSrc.start(now);

      // Soft rain curtain bed (band-limited warm hiss)
      rainSrc = ctx.createBufferSource();
      rainSrc.buffer = rainBuffer;
      rainSrc.loop = true;

      rainHp = ctx.createBiquadFilter();
      rainHp.type = 'highpass';
      rainHp.frequency.setValueAtTime(620, now);

      rainLp = ctx.createBiquadFilter();
      rainLp.type = 'lowpass';
      rainLp.frequency.setValueAtTime(profile.rainHz, now);

      rainGainNode = ctx.createGain();
      rainGainNode.gain.setValueAtTime(0.0001, now);

      rainSrc.connect(rainHp);
      rainHp.connect(rainLp);
      rainLp.connect(rainGainNode);
      rainGainNode.connect(ctx.destination);
      rainSrc.start(now);

      return true;
    } catch {
      return false;
    }
  }

  function applyBeds() {
    if (disposed) return;
    profile = computeAmbienceProfile({...config, mistBoost});
    const shouldPlay = enabled && !hidden;

    if (!shouldPlay) {
      if (ctx && foliageGainNode && rainGainNode) {
        const now = ctx.currentTime;
        try {
          foliageGainNode.gain.setTargetAtTime(0.0001, now, 0.14);
          rainGainNode.gain.setTargetAtTime(0.0001, now, 0.14);
        } catch {}
      }
      return;
    }

    if (!ensureGraph() || !ctx) return;
    try {
      if (ctx.state === 'suspended' && typeof ctx.resume === 'function') {
        ctx.resume().catch(() => {});
      }
      const now = ctx.currentTime;
      foliageFilter.frequency.setTargetAtTime(profile.foliageHz, now, 0.35);
      foliageFilter.Q.setTargetAtTime(profile.foliageQ, now, 0.35);
      foliageGainNode.gain.setTargetAtTime(Math.max(0.0001, profile.foliageGain), now, 0.32);
      if (foliageLfo) {
        foliageLfo.frequency.setTargetAtTime(profile.breezeRateHz, now, 0.4);
      }
      rainLp.frequency.setTargetAtTime(profile.rainHz, now, 0.35);
      rainGainNode.gain.setTargetAtTime(Math.max(0.0001, profile.rainGain), now, 0.32);
    } catch {}
  }

  function playRaindropGrain() {
    if (disposed || !enabled || hidden || !ctx || ctx.state === 'suspended') return;
    try {
      const now = ctx.currentTime;
      const r1 = nextUnit();
      const r2 = nextUnit();
      const panVal = (r1 - 0.5) * 1.1;

      if (typeof ctx.createOscillator === 'function' && r2 > 0.38) {
        // Delicate resonant droplet plink on glass/leaf
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        const f0 = 1350 + r1 * 1150;
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f0, now);
        osc.frequency.exponentialRampToValueAtTime(f0 * 1.48, now + 0.036);

        const peak = clamp(0.0038 + profile.rainGain * 0.32, 0.0028, 0.014);
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(peak, now + 0.005);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.045);

        osc.connect(g);
        if (typeof ctx.createStereoPanner === 'function') {
          const p = ctx.createStereoPanner();
          p.pan.setValueAtTime(clamp(panVal, -0.58, 0.58), now);
          g.connect(p);
          p.connect(ctx.destination);
        } else {
          g.connect(ctx.destination);
        }
        osc.start(now);
        osc.stop(now + 0.052);
      } else if (rainBuffer) {
        // Soft patter tick on fern leaf
        const src = ctx.createBufferSource();
        src.buffer = rainBuffer;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(2200 + r1 * 1500, now);
        bp.Q.setValueAtTime(2.6, now);
        const g = ctx.createGain();
        const peak = clamp(0.0045 + profile.rainGain * 0.35, 0.003, 0.016);
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(peak, now + 0.004);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.028);
        src.connect(bp);
        bp.connect(g);
        g.connect(ctx.destination);
        src.start(now, r2 * 1.4, 0.035);
        src.stop(now + 0.038);
      }
      dropCount++;
    } catch {}
  }

  function playSpiderPawTap(panX = 0, intensity = 1.0) {
    if (disposed || !enabled || hidden || !ctx || ctx.state === 'suspended') return;
    if (!foliageBuffer && !ensureGraph()) return;
    try {
      const now = ctx.currentTime;
      const r1 = nextUnit();
      const r2 = nextUnit();

      // Tiny tactile chitinous foot-tap impulse (high-Q resonant click + soft body damping)
      const durSec = clamp((profile.tapDecayMs / 1000) * (0.85 + r2 * 0.35), 0.006, 0.022);
      const peak = clamp(profile.tapGain * intensity * (0.78 + r1 * 0.42), 0.002, 0.026);
      const freq = clamp(profile.tapFreqHz * (0.86 + r1 * 0.28), 1600, 4800);

      if (typeof ctx.createOscillator === 'function') {
        const osc = ctx.createOscillator();
        const bp = ctx.createBiquadFilter();
        const g = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now);
        osc.frequency.exponentialRampToValueAtTime(freq * 0.56, now + durSec);

        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(freq, now);
        bp.Q.setValueAtTime(profile.tapQ, now);

        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(peak, now + 0.002);
        g.gain.exponentialRampToValueAtTime(0.0001, now + durSec);

        osc.connect(bp);
        bp.connect(g);
        if (typeof ctx.createStereoPanner === 'function') {
          const p = ctx.createStereoPanner();
          p.pan.setValueAtTime(clamp(panX + (r2 - 0.5) * 0.14, -0.45, 0.45), now);
          g.connect(p);
          p.connect(ctx.destination);
        } else {
          g.connect(ctx.destination);
        }
        osc.start(now);
        osc.stop(now + durSec + 0.006);
      }
      tapCount++;
    } catch {}
  }

  function setConfig(next = {}) {
    if (disposed) return getState();
    if (typeof next.enabled === 'boolean') enabled = next.enabled;
    if (typeof next.hidden === 'boolean') hidden = next.hidden;
    if (typeof next.mode === 'string' && VALID_MODES.has(next.mode)) config.mode = next.mode;
    if (typeof next.biome === 'string') config.biome = next.biome;
    if (typeof next.lighting === 'string') config.lighting = next.lighting;
    if (typeof next.substrate === 'string') config.substrate = next.substrate;
    if (Number.isFinite(next.hydration)) config.hydration = next.hydration;
    applyBeds();
    return getState();
  }

  function triggerMistDrips() {
    if (disposed) return;
    mistBoost = 1.0;
    applyBeds();
    if (enabled && !hidden && ensureGraph()) {
      playRaindropGrain();
    }
  }

  function step(dtMs, sample = {}) {
    if (disposed) return getState();
    const dtSec = clamp((Number.isFinite(dtMs) ? dtMs : 16) / 1000, 0.004, 0.12);

    if (mistBoost > 0) {
      mistBoost = Math.max(0, mistBoost - dtSec * 0.14); // fades smoothly over ~7s
      if (enabled && !hidden) applyBeds();
    }

    if (!enabled || hidden) {
      dropAccum = 0;
      tapAccum = 0;
      return getState();
    }
    if (!ensureGraph() || !ctx) return getState();

    // Schedule delicate rain / mist droplets
    if (profile.dropRateHz > 0) {
      dropAccum += dtSec * profile.dropRateHz;
      if (dropAccum >= 1) {
        dropAccum %= 1;
        playRaindropGrain();
      }
    }

    // Schedule barely-audible spider paw micro-taps synced to movement, dance, dig, or gentle awake shifts
    const mode = sample.mode || 'awake';
    const speed = Number.isFinite(sample.speedPxPerSec) ? Math.max(0, sample.speedPxPerSec) : 0;
    const clip = sample.clip || 'idle';
    const sleeping = mode === 'sleeping' || clip === 'sleep';
    const panX = Number.isFinite(sample.x) ? clamp(((sample.x / 1152) - 0.5) * 0.72, -0.36, 0.36) : 0;

    if (!sleeping && !sample.hiding) {
      let tapRate = profile.idleTapRateHz;
      let intensity = 0.65;
      if (speed >= 14) {
        tapRate = clamp(2.8 + (speed / 200) * 6.5, 2.8, 9.5);
        intensity = clamp(0.75 + speed / 260, 0.75, 1.35);
      } else if (clip === 'dance' || clip === 'dig' || clip === 'spin_happy') {
        tapRate = 5.4;
        intensity = 1.05;
      } else if (clip === 'drink' || clip === 'threat' || clip === 'stretch' || clip === 'groom') {
        tapRate = 2.2;
        intensity = 0.78;
      }
      tapAccum += dtSec * tapRate;
      if (tapAccum >= 1) {
        tapAccum %= 1;
        playSpiderPawTap(panX, intensity);
      }
    }

    return getState();
  }

  function getState() {
    const active = enabled && !hidden;
    return {
      enabled,
      hidden,
      active,
      mode: !enabled ? 'off' : profile.mode,
      foliageGain: active ? profile.foliageGain : 0,
      rainGain: active ? profile.rainGain : 0,
      tapGain: active ? profile.tapGain : 0,
      dropRateHz: active ? profile.dropRateHz : 0,
      dropCount,
      tapCount,
      mistBoost: Number(mistBoost.toFixed(3)),
      contextState: ctx?.state || 'uninitialized'
    };
  }

  function dispose() {
    disposed = true;
    dropAccum = 0;
    tapAccum = 0;
    for (const node of [foliageSrc, foliageLfo, rainSrc]) {
      try { node?.stop(); } catch {}
    }
    for (const node of [foliageSrc, foliageFilter, foliageLfo, foliageLfoGain, foliageGainNode, rainSrc, rainHp, rainLp, rainGainNode]) {
      try { node?.disconnect(); } catch {}
    }
    foliageSrc = null;
    foliageFilter = null;
    foliageLfo = null;
    foliageLfoGain = null;
    foliageGainNode = null;
    rainSrc = null;
    rainHp = null;
    rainLp = null;
    rainGainNode = null;
    foliageBuffer = null;
    rainBuffer = null;
  }

  return {
    setConfig,
    step,
    triggerMistDrips,
    playSpiderPawTap,
    getState,
    dispose
  };
}
