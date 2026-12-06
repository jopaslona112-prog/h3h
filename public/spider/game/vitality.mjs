import {clamp} from './catalog.mjs';

export const CRITICAL_HUNGER_THRESHOLD = 25;
export const LOW_HUNGER_THRESHOLD = 45;

/**
 * Pure biological vitality & hunger visual indicator model.
 * Maps spider satiety (`hunger` in [0..100]) to smooth material brightness,
 * subtle vitality aura intensity/scale/color, and eye/chelicera liveliness.
 * When hunger drops to critically low levels (<= 25), both spider brightness
 * and its subtle surrounding glow visibly dim.
 */
export function computeHungerVitality(hunger) {
  const h = Number.isFinite(hunger) ? clamp(hunger, 0, 100) : 56;

  // Piecewise-smooth vitality curve with a clear visual drop in the critical hunger zone (<= 25)
  let vitality;
  if (h <= CRITICAL_HUNGER_THRESHOLD) {
    const t = h / CRITICAL_HUNGER_THRESHOLD; // 0..1
    vitality = 0.08 + t * t * 0.24; // 0.08 .. 0.32
  } else if (h <= LOW_HUNGER_THRESHOLD) {
    const t = (h - CRITICAL_HUNGER_THRESHOLD) / (LOW_HUNGER_THRESHOLD - CRITICAL_HUNGER_THRESHOLD);
    vitality = 0.32 + t * 0.34; // 0.32 .. 0.66
  } else {
    const t = (h - LOW_HUNGER_THRESHOLD) / (100 - LOW_HUNGER_THRESHOLD);
    vitality = 0.66 + Math.pow(t, 0.85) * 0.34; // 0.66 .. 1.00
  }

  let tier = 'healthy';
  if (h <= CRITICAL_HUNGER_THRESHOLD) tier = 'critical';
  else if (h <= LOW_HUNGER_THRESHOLD) tier = 'low';
  else if (h >= 78) tier = 'radiant';

  // Spider body PBR albedo brightness & subtle saturation shift
  // Well-fed: crisp 1.00–1.08; critical hunger: visibly dimmed 0.44–0.58
  const brightness = 0.44 + vitality * 0.64;
  const saturation = 0.50 + vitality * 0.50;

  // Subtle biological self-luminance (gives well-fed spider gentle warmth; vanishes when starving)
  const emissiveStrength = Math.max(0, (vitality - 0.28) / 0.72) * 0.16;

  // Subtle surrounding glow aura (warm & softly visible when fed, fades to faint dim wisp when critical)
  const auraOpacity = 0.03 + Math.pow(vitality, 1.35) * 0.45; // ~0.04 at critical -> ~0.48 when full
  const auraScale = 0.70 + vitality * 0.48; // 0.74 -> 1.18

  // Glossy eye specular glint & emerald chelicera liveliness
  const eyeGlintBrightness = 0.32 + vitality * 0.68;

  // Palette color shift: warm amber-mint vitality glow -> cool muted slate when critically hungry
  const auraColorHex =
    tier === 'critical'
      ? 0x6f7f86
      : tier === 'low'
        ? 0xb6c6a8
        : tier === 'radiant'
          ? 0xfff0c4
          : 0xddf4d8;

  // 2D Canvas fallback parity values
  const cssBrightness = Number((0.54 + vitality * 0.50).toFixed(3));
  const cssSaturate = Number((0.55 + vitality * 0.49).toFixed(3));

  return {
    hunger: Math.round(h),
    tier,
    isCritical: h <= CRITICAL_HUNGER_THRESHOLD,
    vitality: Number(vitality.toFixed(4)),
    brightness: Number(brightness.toFixed(4)),
    saturation: Number(saturation.toFixed(4)),
    emissiveStrength: Number(emissiveStrength.toFixed(4)),
    auraOpacity: Number(auraOpacity.toFixed(4)),
    auraScale: Number(auraScale.toFixed(4)),
    eyeGlintBrightness: Number(eyeGlintBrightness.toFixed(4)),
    auraColorHex,
    cssBrightness,
    cssSaturate
  };
}
