import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MOLT_ANIM_DURATION,
  MOLT_DUST_COUNT,
  evaluateMoltAnimation,
  createMoltDustSystem,
  spawnMoltDustBurst,
  stepMoltDust
} from '../public/spider/game/molt-fx.mjs';

test('evaluateMoltAnimation transitions through split, emerge, harden, and done with temporary transparency and color shift', () => {
  const start = evaluateMoltAnimation(0.05, 0.9, 1.04);
  const peak = evaluateMoltAnimation(0.36, 0.9, 1.04);
  const hardening = evaluateMoltAnimation(0.75, 0.9, 1.04);
  const done = evaluateMoltAnimation(1.0, 0.9, 1.04);

  assert.equal(start.phase, 'split');
  assert.equal(peak.phase, 'emerge');
  assert.equal(hardening.phase, 'harden');
  assert.equal(done.phase, 'done');

  // Exoskeleton visibly separates from spider during emergence
  assert.ok(start.separation < 0.15);
  assert.ok(peak.separation > start.separation);
  assert.equal(hardening.separation, 1);
  assert.ok(peak.lidLift > start.lidLift, 'carapace lid hinges open as spider emerges');

  // Temporary translucency & pale teneral color shift peak during emergence then fully restore
  assert.ok(peak.spiderOpacity < 0.74, `expected temporary translucency < 0.74, got ${peak.spiderOpacity}`);
  assert.ok(peak.teneralColorMix > 0.65, `expected strong temporary color shift > 0.65, got ${peak.teneralColorMix}`);
  assert.ok(hardening.spiderOpacity > peak.spiderOpacity);
  assert.equal(done.spiderOpacity, 1);
  assert.equal(done.teneralColorMix, 0);

  // Spider grows from preScale to postScale
  assert.ok(done.visualScale >= 1.04);
  assert.ok(MOLT_ANIM_DURATION >= 4.0);
});

test('molt dust particle system spawns, drifts with finite positions, and settles back to zero', () => {
  const sys = createMoltDustSystem(MOLT_DUST_COUNT);
  assert.equal(sys.activeCount, 0);

  const spawned = spawnMoltDustBurst(sys, {x: 0.4, y: 0.35, z: 0.2}, 0.3, 1.0, 34);
  assert.equal(spawned, 34);
  assert.equal(sys.activeCount, 34);

  // Step 0.4s -> particles should be visible and drifting outward/upward
  let active = 0;
  for (let i = 0; i < 10; i++) {
    active = stepMoltDust(sys, 0.04, false);
  }
  assert.ok(active >= 30);
  const sample = sys.particles.find((p) => p.active);
  assert.ok(sample && sample.opacity > 0.3 && sample.scale > 0);
  for (const v of [sample.x, sample.y, sample.z, sample.opacity, sample.scale]) {
    assert.ok(Number.isFinite(v));
  }

  // Step 6s total -> all particles fade out cleanly
  for (let i = 0; i < 150; i++) {
    active = stepMoltDust(sys, 0.04, false);
  }
  assert.equal(active, 0);
  assert.equal(sys.activeCount, 0);
});
