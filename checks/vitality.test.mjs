import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CRITICAL_HUNGER_THRESHOLD,
  LOW_HUNGER_THRESHOLD,
  computeHungerVitality
} from '../public/spider/game/vitality.mjs';

test('computeHungerVitality dims brightness and aura sharply when hunger is critically low', () => {
  const starving = computeHungerVitality(12);
  const criticalEdge = computeHungerVitality(CRITICAL_HUNGER_THRESHOLD);
  const low = computeHungerVitality(LOW_HUNGER_THRESHOLD);
  const healthy = computeHungerVitality(68);
  const full = computeHungerVitality(95);

  assert.equal(starving.tier, 'critical');
  assert.equal(starving.isCritical, true);
  assert.equal(criticalEdge.isCritical, true);
  assert.equal(low.tier, 'low');
  assert.equal(low.isCritical, false);
  assert.equal(healthy.tier, 'healthy');
  assert.equal(full.tier, 'radiant');

  // Monotonic progression from critically low hunger up to well-fed
  assert.ok(starving.vitality < criticalEdge.vitality);
  assert.ok(criticalEdge.vitality < low.vitality);
  assert.ok(low.vitality < healthy.vitality);
  assert.ok(healthy.vitality < full.vitality);

  // Visually meaningful separation between critical hunger and well-fed states
  assert.ok(starving.brightness <= 0.58, `expected critically hungry brightness <= 0.58, got ${starving.brightness}`);
  assert.ok(full.brightness >= 1.0, `expected well-fed brightness >= 1.0, got ${full.brightness}`);
  assert.ok(starving.auraOpacity <= 0.10, `expected critically hungry auraOpacity <= 0.10, got ${starving.auraOpacity}`);
  assert.ok(full.auraOpacity >= 0.42, `expected well-fed auraOpacity >= 0.42, got ${full.auraOpacity}`);
  assert.ok(starving.eyeGlintBrightness < 0.55);
  assert.ok(full.eyeGlintBrightness > 0.92);
});

test('computeHungerVitality clamps out-of-range and non-finite inputs safely', () => {
  const neg = computeHungerVitality(-20);
  const over = computeHungerVitality(180);
  const fallback = computeHungerVitality(undefined);

  assert.equal(neg.hunger, 0);
  assert.equal(neg.isCritical, true);
  assert.ok(neg.brightness > 0.4 && neg.brightness < 0.5);

  assert.equal(over.hunger, 100);
  assert.equal(over.tier, 'radiant');
  assert.ok(over.auraOpacity <= 0.5);

  assert.equal(fallback.hunger, 56);
  assert.equal(fallback.tier, 'healthy');
  for (const k of ['vitality', 'brightness', 'saturation', 'auraOpacity', 'auraScale', 'cssBrightness', 'cssSaturate']) {
    assert.ok(Number.isFinite(fallback[k]), `${k} must be finite`);
  }
});
