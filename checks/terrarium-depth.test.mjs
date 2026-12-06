import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getBiomeAtmosphere,
  computeParallaxOffset,
  lerpParallax,
  computeShadowMetrics,
  computeRayIntensity
} from '../public/spider/game/depth.mjs';

test('getBiomeAtmosphere returns distinct lighting palettes for all biome and lighting pairs', () => {
  const forestDay = getBiomeAtmosphere('forest', 'day');
  const forestNight = getBiomeAtmosphere('forest', 'night');
  const amberDay = getBiomeAtmosphere('amber', 'day');
  const moonNight = getBiomeAtmosphere('moon', 'night');

  assert.notEqual(forestDay.rayColor, forestNight.rayColor);
  assert.notEqual(forestDay.rayColor, amberDay.rayColor);
  assert.notEqual(amberDay.moteCore, moonNight.moteCore);
  assert.equal(getBiomeAtmosphere('unknown', 'day').rayColor, forestDay.rayColor);
});

test('computeParallaxOffset respects reduced motion and clamps pointer bounds', () => {
  assert.deepEqual(computeParallaxOffset({x: 0.9, y: 0.1}, true), {x: 0, y: 0});
  assert.deepEqual(computeParallaxOffset(null, false), {x: 0, y: 0});

  const center = computeParallaxOffset({x: 0.5, y: 0.5}, false, 16, 10);
  assert.equal(Math.abs(center.x), 0);
  assert.equal(Math.abs(center.y), 0);

  const farRight = computeParallaxOffset({x: 2.5, y: -1.5}, false, 16, 10);
  assert.equal(farRight.x, -16);
  assert.equal(farRight.y, 10);
});

test('lerpParallax eases smoothly toward target', () => {
  const step = lerpParallax({x: 0, y: 0}, {x: 10, y: -20}, 0.25);
  assert.equal(step.x, 2.5);
  assert.equal(step.y, -5);
});

test('computeShadowMetrics contracts core shadow and softens opacity during spider jump', () => {
  const grounded = computeShadowMetrics(545, 0, 1);
  const midJump = computeShadowMetrics(545, 110, 1);

  assert.ok(midJump.coreRx < grounded.coreRx, 'core shadow should shrink when jumping');
  assert.ok(midJump.coreAlpha < grounded.coreAlpha, 'core shadow should lighten when jumping');
  assert.ok(midJump.outerRx > grounded.outerRx, 'penumbra should spread slightly when jumping');
  assert.ok(midJump.outerAlpha < grounded.outerAlpha, 'penumbra should soften when jumping');
});

test('computeRayIntensity stays steady under reduced motion and oscillates smoothly otherwise', () => {
  assert.equal(computeRayIntensity(0.16, 1234, 1, true), 0.16);
  const a = computeRayIntensity(0.16, 0, 0, false);
  const b = computeRayIntensity(0.16, 4400, 0, false);
  assert.ok(a >= 0.12 && a <= 0.165);
  assert.ok(b >= 0.12 && b <= 0.165);
  assert.notEqual(a, b);
});
