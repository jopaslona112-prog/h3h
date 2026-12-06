const clamp = (n, min, max) => Math.max(min, Math.min(max, n));

export const MAX_MOLTS = 8;
export const BASE_SPIDER_SCALE = 0.64;

/**
 * Cumulative feeding nutrition thresholds (from prey `growth` values:
 * fly=4, beetle=6, cricket=7, worm=8) required to trigger each successive molt.
 * First molt occurs after 1–3 successful hunts (10 nutrition) so players
 * immediately witness ecdysis and visible size growth during normal play.
 */
export const MOLT_THRESHOLDS = Object.freeze([10, 22, 36, 52, 70, 92, 118, 148]);

/**
 * Safely normalizes molting progression fields on a pet record without breaking
 * legacy v15/v17 saves or out-of-range values.
 */
export function normalizeMoltData(pet) {
  const rawMolts = Number.isSafeInteger(pet.molts) && pet.molts >= 0 ? pet.molts : 0;
  const rawFood = Number.isFinite(pet.moltFood) && pet.moltFood >= 0 ? pet.moltFood : 0;
  const rawLastMolt = Number.isFinite(pet.lastMoltAt) && pet.lastMoltAt >= 0 ? pet.lastMoltAt : 0;
  pet.molts = clamp(rawMolts, 0, MAX_MOLTS);
  pet.moltFood = Math.min(9999, Math.round(rawFood * 100) / 100);
  pet.lastMoltAt = rawLastMolt;
  return pet;
}

/**
 * Computes the spider's target visual growth scale combining:
 *  - Base spiderling scale (0.64)
 *  - Discrete size jumps after each completed molt (+0.072 per molt)
 *  - Subtle gradual plumping as nutrition builds toward the next molt (+0.022)
 *  - Multi-day life stage maturity bonus (+0.045 per stage)
 */
export function computeSpiderGrowthScale(pet) {
  const molts = clamp(Number.isSafeInteger(pet?.molts) ? pet.molts : 0, 0, MAX_MOLTS);
  const moltFood = Number.isFinite(pet?.moltFood) && pet.moltFood > 0 ? pet.moltFood : 0;
  const stage = clamp(Number.isFinite(pet?.stage) ? pet.stage : 0, 0, 3);

  const prevThreshold = molts > 0 ? MOLT_THRESHOLDS[molts - 1] : 0;
  const nextThreshold = molts < MAX_MOLTS ? MOLT_THRESHOLDS[molts] : null;
  const subMoltFraction = nextThreshold
    ? clamp((moltFood - prevThreshold) / Math.max(1, nextThreshold - prevThreshold), 0, 1)
    : 1;

  const moltBonus = molts * 0.072;
  const preMoltPlump = nextThreshold ? subMoltFraction * 0.022 : 0;
  const stageBonus = stage * 0.045;

  return Math.round(clamp(BASE_SPIDER_SCALE + moltBonus + preMoltPlump + stageBonus, 0.62, 1.38) * 1000) / 1000;
}

/**
 * Returns derived UI & 3D presentation metrics for the spider's current molting stage.
 */
export function getMoltStatus(pet) {
  const molts = clamp(Number.isSafeInteger(pet?.molts) ? pet.molts : 0, 0, MAX_MOLTS);
  const moltFood = Number.isFinite(pet?.moltFood) && pet.moltFood > 0 ? pet.moltFood : 0;
  const lastMoltAt = Number.isFinite(pet?.lastMoltAt) && pet.lastMoltAt > 0 ? pet.lastMoltAt : 0;
  const prevThreshold = molts > 0 ? MOLT_THRESHOLDS[molts - 1] : 0;
  const nextThreshold = molts < MAX_MOLTS ? MOLT_THRESHOLDS[molts] : null;

  let moltProgress = 100;
  let moltRemaining = 0;
  if (nextThreshold !== null) {
    const span = Math.max(1, nextThreshold - prevThreshold);
    const earned = Math.max(0, moltFood - prevThreshold);
    moltProgress = Math.round(clamp(earned / span, 0, 1) * 100);
    moltRemaining = Math.max(0, Math.ceil(nextThreshold - moltFood));
  }

  const sizeScale = computeSpiderGrowthScale(pet);
  const sizePercent = Math.round((sizeScale / BASE_SPIDER_SCALE) * 100);

  return {
    molts,
    maxMolts: MAX_MOLTS,
    moltFood,
    prevThreshold,
    nextThreshold,
    moltProgress,
    moltRemaining,
    sizeScale,
    sizePercent,
    lastMoltAt
  };
}

/**
 * Applies nutrition from a successful hunt & feeding to the pet, advancing
 * molts whenever cumulative feeding crosses one or more molt thresholds.
 */
export function applyMoltFeeding(pet, nutrition, now = Date.now()) {
  normalizeMoltData(pet);
  const gain = Number.isFinite(nutrition) && nutrition > 0 ? nutrition : 0;
  pet.moltFood = Math.min(9999, Math.round((pet.moltFood + gain) * 100) / 100);

  let moltsGained = 0;
  while (pet.molts < MAX_MOLTS && pet.moltFood >= MOLT_THRESHOLDS[pet.molts]) {
    pet.molts += 1;
    moltsGained += 1;
    pet.lastMoltAt = now;
  }

  return {
    molted: moltsGained > 0,
    moltsGained,
    ...getMoltStatus(pet)
  };
}
