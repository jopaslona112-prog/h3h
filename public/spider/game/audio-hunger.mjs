import {clamp} from './catalog.mjs';
import {CRITICAL_HUNGER_THRESHOLD} from './vitality.mjs';

export const WARNING_HUNGER_THRESHOLD = 35;

/**
 * Pure calculation mapping spider satiety (`hunger` in [0..100]) to subtle
 * Web Audio low-frequency tension drone & delicate anxiety signal parameters.
 * Silent when well-fed (> 35), whispering lightly in [26..35], and intensifying
 * smoothly below critical hunger (<= 25).
 */
export function computeHungerAudioProfile(hunger, sleeping = false) {
  const h = Number.isFinite(hunger) ? clamp(hunger, 0, 100) : 56;
  const isCritical = h <= CRITICAL_HUNGER_THRESHOLD;

  let alarmIntensity = 0;
  if (h <= CRITICAL_HUNGER_THRESHOLD) {
    const t = (CRITICAL_HUNGER_THRESHOLD - h) / CRITICAL_HUNGER_THRESHOLD; // 0..1
    alarmIntensity = 0.24 + Math.pow(t, 0.85) * 0.76; // 0.24..1.00
  } else if (h < WARNING_HUNGER_THRESHOLD) {
    const t = (WARNING_HUNGER_THRESHOLD - h) / (WARNING_HUNGER_THRESHOLD - CRITICAL_HUNGER_THRESHOLD);
    alarmIntensity = t * 0.24; // 0..0.24
  }

  const sleepMul = sleeping ? 0.55 : 1.0;
  const eff = alarmIntensity * sleepMul;
  const active = eff > 0.01;

  // Deep velvety terrarium-glass low-frequency hum (68 Hz -> 50 Hz) + gentle slow beating
  const droneGain = active ? Number((0.007 + eff * 0.058).toFixed(4)) : 0;
  const droneFreqHz = Number((68 - alarmIntensity * 18).toFixed(2));
  const subDetuneHz = Number((1.2 + alarmIntensity * 2.4).toFixed(2));
  const filterCutoffHz = Number((135 + alarmIntensity * 135).toFixed(1));
  const lfoRateHz = Number((0.32 + alarmIntensity * 0.68).toFixed(3));

  // Subtle descending tension chime interval (more frequent as hunger grows critical)
  const pingIntervalMs = active ? Math.round(9200 - alarmIntensity * 5600) : 0;
  const pingGain = active ? Number((0.005 + eff * 0.022).toFixed(4)) : 0;
  const pingFreqHz = Number((466.16 - alarmIntensity * 46).toFixed(2)); // Bb4 -> ~G#4

  const mode = !active ? 'calm' : isCritical ? 'critical' : 'warning';

  return {
    hunger: Math.round(h),
    active,
    isCritical,
    mode,
    alarmIntensity: Number(alarmIntensity.toFixed(4)),
    droneGain,
    droneFreqHz,
    subDetuneHz,
    filterCutoffHz,
    lfoRateHz,
    pingIntervalMs,
    pingGain,
    pingFreqHz
  };
}

/**
 * Procedural Web Audio controller for the spider's hunger anxiety soundscape:
 * - Smooth, velvety low-frequency dual-oscillator drone through a warm low-pass filter
 * - Slow breathing LFO modulation that speeds up slightly under critical hunger
 * - Subtle periodic twin-tone descending tension signals
 * - Gentle consonant relief chord when feeding relieves critical hunger
 * Fully respects browser autoplay rules, mute toggle, tab visibility, and clean disposal.
 */
export function createHungerAudioEngine(getOrCreateContext) {
  let ctx = null;
  let oscA = null;
  let oscB = null;
  let oscBGain = null;
  let filter = null;
  let droneGain = null;
  let lfo = null;
  let lfoGain = null;
  let pingTimer = 0;
  let disposed = false;

  let enabled = false;
  let hidden = false;
  let profile = computeHungerAudioProfile(56, false);

  function clearPingTimer() {
    if (pingTimer) {
      clearTimeout(pingTimer);
      pingTimer = 0;
    }
  }

  function ensureGraph() {
    if (disposed || oscA) return Boolean(oscA);
    ctx = typeof getOrCreateContext === 'function' ? getOrCreateContext() : null;
    if (!ctx) return false;

    try {
      const now = ctx.currentTime;
      oscA = ctx.createOscillator();
      oscA.type = 'sine';
      oscA.frequency.setValueAtTime(profile.droneFreqHz, now);

      oscB = ctx.createOscillator();
      oscB.type = 'triangle';
      oscB.frequency.setValueAtTime(profile.droneFreqHz * 2 + profile.subDetuneHz, now);

      oscBGain = ctx.createGain();
      oscBGain.gain.setValueAtTime(0.22, now);

      filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(profile.filterCutoffHz, now);
      filter.Q.setValueAtTime(1.5, now);

      droneGain = ctx.createGain();
      droneGain.gain.setValueAtTime(0.0001, now);

      lfo = ctx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.setValueAtTime(profile.lfoRateHz, now);

      lfoGain = ctx.createGain();
      lfoGain.gain.setValueAtTime(0, now);

      oscA.connect(filter);
      oscB.connect(oscBGain);
      oscBGain.connect(filter);
      filter.connect(droneGain);
      droneGain.connect(ctx.destination);

      lfo.connect(lfoGain);
      lfoGain.connect(droneGain.gain);

      oscA.start(now);
      oscB.start(now);
      lfo.start(now);
      return true;
    } catch {
      return false;
    }
  }

  function triggerAnxietyPing(p) {
    if (disposed || !enabled || hidden || !p.active || !ctx) return;
    if (ctx.state === 'suspended') return;
    try {
      const now = ctx.currentTime;
      // Subtle twin-tone descending sigh (minor second tension) with silky envelope
      const osc = ctx.createOscillator();
      const sub = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(p.pingFreqHz, now);
      osc.frequency.exponentialRampToValueAtTime(p.pingFreqHz * 0.9438, now + 0.34); // -1 semitone subtle sigh

      sub.type = 'sine';
      sub.frequency.setValueAtTime(p.pingFreqHz * 0.5, now);
      sub.frequency.exponentialRampToValueAtTime(p.pingFreqHz * 0.4719, now + 0.34);

      const peak = Math.max(0.002, p.pingGain);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(peak, now + 0.045);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.48);

      osc.connect(gain);
      sub.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now);
      sub.start(now);
      osc.stop(now + 0.52);
      sub.stop(now + 0.52);
    } catch {}
  }

  function scheduleNextPing() {
    clearPingTimer();
    if (disposed || !enabled || hidden || !profile.active || profile.pingIntervalMs <= 0) return;
    pingTimer = setTimeout(() => {
      pingTimer = 0;
      triggerAnxietyPing(profile);
      scheduleNextPing();
    }, profile.pingIntervalMs);
  }

  function applyAudioParams() {
    if (disposed) return;
    const shouldSound = enabled && !hidden && profile.active;

    if (!shouldSound) {
      clearPingTimer();
      if (ctx && droneGain && lfoGain) {
        const now = ctx.currentTime;
        try {
          lfoGain.gain.setTargetAtTime(0, now, 0.08);
          droneGain.gain.setTargetAtTime(0.0001, now, 0.14);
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
      oscA.frequency.setTargetAtTime(profile.droneFreqHz, now, 0.25);
      oscB.frequency.setTargetAtTime(profile.droneFreqHz * 2 + profile.subDetuneHz, now, 0.25);
      filter.frequency.setTargetAtTime(profile.filterCutoffHz, now, 0.25);
      lfo.frequency.setTargetAtTime(profile.lfoRateHz, now, 0.25);
      droneGain.gain.setTargetAtTime(profile.droneGain, now, 0.22);
      lfoGain.gain.setTargetAtTime(profile.droneGain * 0.28, now, 0.22);
    } catch {}

    if (!pingTimer) {
      scheduleNextPing();
    }
  }

  function update(next = {}) {
    if (disposed) return getState();
    const prevWasCritical = profile.isCritical && enabled;
    if (typeof next.enabled === 'boolean') enabled = next.enabled;
    if (typeof next.hidden === 'boolean') hidden = next.hidden;
    const nextHunger = Number.isFinite(next.hunger) ? next.hunger : profile.hunger;
    const nextSleeping = typeof next.sleeping === 'boolean' ? next.sleeping : false;
    profile = computeHungerAudioProfile(nextHunger, nextSleeping);

    // If user just enabled sound while spider is already critically hungry, play an immediate subtle cue
    const justEnteredCritical = enabled && !hidden && profile.isCritical && !prevWasCritical;
    applyAudioParams();
    if (justEnteredCritical) {
      triggerAnxietyPing(profile);
    }
    return getState();
  }

  function playReliefTone() {
    if (disposed || !enabled || hidden) return;
    ctx = ctx || (typeof getOrCreateContext === 'function' ? getOrCreateContext() : null);
    if (!ctx) return;
    try {
      if (ctx.state === 'suspended' && typeof ctx.resume === 'function') {
        ctx.resume().catch(() => {});
      }
      const now = ctx.currentTime;
      const notes = [392.0, 587.33]; // G4 -> D5 warm consonant fifth relief
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + idx * 0.08);
        g.gain.setValueAtTime(0.0001, now + idx * 0.08);
        g.gain.linearRampToValueAtTime(0.022, now + idx * 0.08 + 0.03);
        g.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.08 + 0.36);
        osc.connect(g);
        g.connect(ctx.destination);
        osc.start(now + idx * 0.08);
        osc.stop(now + idx * 0.08 + 0.4);
      });
    } catch {}
  }

  function getState() {
    return {
      enabled,
      hidden,
      active: enabled && !hidden && profile.active,
      mode: !enabled ? 'off' : profile.mode,
      isCritical: profile.isCritical,
      alarmIntensity: profile.alarmIntensity,
      droneGain: enabled && !hidden ? profile.droneGain : 0,
      droneFreqHz: profile.droneFreqHz,
      pingIntervalMs: enabled && !hidden ? profile.pingIntervalMs : 0,
      contextState: ctx?.state || 'uninitialized'
    };
  }

  function dispose() {
    disposed = true;
    clearPingTimer();
    try {
      oscA?.stop();
      oscB?.stop();
      lfo?.stop();
    } catch {}
    try {
      oscA?.disconnect();
      oscB?.disconnect();
      oscBGain?.disconnect();
      filter?.disconnect();
      droneGain?.disconnect();
      lfo?.disconnect();
      lfoGain?.disconnect();
    } catch {}
    oscA = null;
    oscB = null;
    oscBGain = null;
    filter = null;
    droneGain = null;
    lfo = null;
    lfoGain = null;
  }

  return {
    update,
    playReliefTone,
    getState,
    dispose
  };
}
