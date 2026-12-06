const clamp = (n, min, max) => Math.max(min, Math.min(max, n));

const HOUR_MS = 3_600_000;
const INTERACTION_WINDOW_MS = 30 * 60 * 1000; // 30-minute active interaction frequency window
const MAX_STORED_INTERACTIONS = 12;

export const MOOD_PROFILES = Object.freeze({
  joyful: {
    id: 'joyful',
    label: 'Игривое',
    short: 'Бодрый',
    icon: '✦',
    thought: 'В отличном настроении! Бодро исследует мох и готов к новой охоте.',
    speedMultiplier: 1.32,
    wanderIntervalMul: 0.52,
    postureLift: 0.032,
    palpRate: 1.45,
    activityLevel: 1.35
  },
  calm: {
    id: 'calm',
    label: 'Спокойное',
    short: 'Спокойный',
    icon: '●',
    thought: 'Чувствует себя уютно и неспешно осматривает террариум.',
    speedMultiplier: 1.0,
    wanderIntervalMul: 1.0,
    postureLift: 0,
    palpRate: 1.0,
    activityLevel: 1.0
  },
  shy: {
    id: 'shy',
    label: 'Настороженное',
    short: 'Скучает',
    icon: '◔',
    thought: 'Заскучал и ждёт вашего внимания или вкусного жучка.',
    speedMultiplier: 0.72,
    wanderIntervalMul: 1.45,
    postureLift: -0.04,
    palpRate: 0.62,
    activityLevel: 0.65
  },
  hiding: {
    id: 'hiding',
    label: 'Прячется',
    short: 'В укрытии',
    icon: '⌂',
    thought: 'Давно не кормили — спрятался в домике. Выпустите жучка или погладьте его!',
    speedMultiplier: 0.58,
    wanderIntervalMul: 1.9,
    postureLift: -0.085,
    palpRate: 0.35,
    activityLevel: 0.3
  }
});

/**
 * Safely normalizes persisted mood & interaction tracking fields without mutating
 * unknown legacy structures improperly.
 */
export function normalizeMoodData(pet, now = Date.now()) {
  const defaultMood = clamp(
    Math.round(42 + ((Number.isFinite(pet.hunger) ? pet.hunger : 56) - 50) * 0.35 + ((Number.isFinite(pet.trust) ? pet.trust : 25) - 20) * 0.25),
    24,
    80
  );
  pet.mood = Number.isFinite(pet.mood) ? clamp(Math.round(pet.mood * 10) / 10, 0, 100) : defaultMood;
  pet.huntStreak = Number.isSafeInteger(pet.huntStreak) && pet.huntStreak >= 0 ? Math.min(99, pet.huntStreak) : 0;
  pet.huntsTotal = Number.isSafeInteger(pet.huntsTotal) && pet.huntsTotal >= 0 ? Math.min(9999, pet.huntsTotal) : 0;
  pet.lastMealAt = Number.isFinite(pet.lastMealAt) && pet.lastMealAt >= 0
    ? pet.lastMealAt
    : (Number.isFinite(pet.lastFeed) && pet.lastFeed > 0 ? pet.lastFeed : (Number.isFinite(pet.born) ? pet.born : now));
  pet.lastInteractionAt = Number.isFinite(pet.lastInteractionAt) && pet.lastInteractionAt >= 0
    ? pet.lastInteractionAt
    : (Number.isFinite(pet.lastCare) && pet.lastCare > 0 ? pet.lastCare : (Number.isFinite(pet.updated) ? pet.updated : now));
  const rawList = Array.isArray(pet.interactionLog) ? pet.interactionLog : [];
  pet.interactionLog = rawList
    .filter(ts => Number.isFinite(ts) && ts > 0 && ts <= now + 60_000)
    .slice(-MAX_STORED_INTERACTIONS);
  return pet;
}

/**
 * Applies realistic passive mood drift over elapsed time `elapsedMs` when the
 * spider isn't fed or interacted with.
 */
export function applyPassiveMoodDecay(pet, elapsedMs, now) {
  normalizeMoodData(pet, now);
  const hours = Math.max(0, elapsedMs) / HOUR_MS;
  if (hours <= 0.0001) return pet;

  const hoursSinceMeal = Math.max(0, (now - pet.lastMealAt) / HOUR_MS);
  const hoursSinceInteraction = Math.max(0, (now - pet.lastInteractionAt) / HOUR_MS);

  // Gentle baseline decay (~2.2 pts/hr), accelerated if hungry or ignored for long stretches
  let drainPerHour = 2.2;
  if (pet.hunger < 38 || hoursSinceMeal >= 5) drainPerHour += 2.6;
  if (pet.hunger < 24 || hoursSinceMeal >= 9) drainPerHour += 3.0;
  if (hoursSinceInteraction >= 4) drainPerHour += 1.4;

  pet.mood = clamp(Math.round((pet.mood - drainPerHour * hours) * 10) / 10, 0, 100);
  if (hoursSinceMeal >= 10) {
    pet.huntStreak = 0;
  }
  pet.interactionLog = pet.interactionLog.filter(ts => now - ts <= INTERACTION_WINDOW_MS);
  return pet;
}

/**
 * Records a user interaction (pet, play, feed, eat, wake) and adjusts mood based on
 * interaction frequency and hunting success streaks.
 */
export function applyMoodEvent(pet, eventType, now = Date.now(), meta = {}) {
  normalizeMoodData(pet, now);
  pet.interactionLog = pet.interactionLog.filter(ts => now - ts <= INTERACTION_WINDOW_MS);
  const recentCount = pet.interactionLog.length;

  // Frequent warm interactions create a lively rhythm bonus (diminishing slightly if spammed)
  const frequencyBonus = recentCount >= 2 && recentCount <= 6 ? 3 : recentCount === 1 ? 1.5 : 0;

  let delta = 0;
  if (eventType === 'eat') {
    const nutrition = Number.isFinite(meta.nutrition) ? meta.nutrition : 4;
    pet.huntsTotal += 1;
    pet.huntStreak = Math.min(12, pet.huntStreak + 1);
    pet.lastMealAt = now;
    pet.lastInteractionAt = now;
    pet.interactionLog.push(now);
    const streakBonus = Math.min(8, (pet.huntStreak - 1) * 2.5);
    const moltBonus = meta.molted ? 8 : 0;
    delta = 12 + nutrition * 0.9 + streakBonus + moltBonus;
  } else if (eventType === 'feed') {
    pet.lastInteractionAt = now;
    pet.interactionLog.push(now);
    delta = 5 + frequencyBonus * 0.6;
  } else if (eventType === 'pet') {
    pet.lastInteractionAt = now;
    pet.interactionLog.push(now);
    delta = 9 + frequencyBonus;
  } else if (eventType === 'play') {
    pet.lastInteractionAt = now;
    pet.interactionLog.push(now);
    delta = 11 + frequencyBonus;
  } else if (eventType === 'wake') {
    pet.lastInteractionAt = now;
    delta = 3;
  } else if (eventType === 'daily') {
    pet.lastInteractionAt = now;
    delta = 4;
  }

  pet.interactionLog = pet.interactionLog.slice(-MAX_STORED_INTERACTIONS);
  pet.mood = clamp(Math.round((pet.mood + delta) * 10) / 10, 0, 100);
  return getMoodStatus(pet, now);
}

/**
 * Evaluates the spider's current mood score, state ('joyful' | 'calm' | 'shy' | 'hiding'),
 * shelter-hiding trigger, and behavioral multipliers.
 */
export function getMoodStatus(pet, now = Date.now()) {
  const baseMood = Number.isFinite(pet?.mood) ? clamp(pet.mood, 0, 100) : 60;
  const hunger = Number.isFinite(pet?.hunger) ? clamp(pet.hunger, 0, 100) : 56;
  const energy = Number.isFinite(pet?.energy) ? clamp(pet.energy, 0, 100) : 80;
  const lastMealAt = Number.isFinite(pet?.lastMealAt) && pet.lastMealAt > 0
    ? pet.lastMealAt
    : (Number.isFinite(pet?.born) ? pet.born : now);
  const hoursSinceMeal = Math.max(0, (now - lastMealAt) / HOUR_MS);
  const recentInteractions = Array.isArray(pet?.interactionLog)
    ? pet.interactionLog.filter(ts => now - ts <= INTERACTION_WINDOW_MS).length
    : 0;
  const huntStreak = Number.isSafeInteger(pet?.huntStreak) ? pet.huntStreak : 0;

  // Hunger and recent interaction rhythm modulate effective mood score smoothly
  const hungerAdjust = hunger < 26 ? -(26 - hunger) * 0.85 : hunger > 70 ? (hunger - 70) * 0.2 : 0;
  const interactionAdjust = Math.min(10, recentInteractions * 2.5);
  const streakAdjust = Math.min(8, huntStreak * 2);
  const fatiguePenalty = energy < 20 ? -6 : 0;

  const score = Math.round(clamp(baseMood + hungerAdjust + interactionAdjust + streakAdjust + fatiguePenalty, 0, 100));

  // Long unfed & hungry spiders naturally retreat into shelter for safety!
  const unfedHide = hunger <= 24 && (hoursSinceMeal >= 4 || score < 32);
  const shouldHide = !pet?.prey && (score < 24 || unfedHide);

  let state = 'calm';
  if (shouldHide) state = 'hiding';
  else if (score >= 76) state = 'joyful';
  else if (score < 42) state = 'shy';

  const profile = MOOD_PROFILES[state];

  return {
    score,
    state,
    label: profile.label,
    short: profile.short,
    icon: profile.icon,
    thought: profile.thought,
    shouldHide,
    hoursSinceMeal: Math.round(hoursSinceMeal * 10) / 10,
    recentInteractions,
    huntStreak,
    speedMultiplier: profile.speedMultiplier,
    wanderIntervalMul: profile.wanderIntervalMul,
    postureLift: profile.postureLift,
    palpRate: profile.palpRate,
    activityLevel: profile.activityLevel
  };
}
