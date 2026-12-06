import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getLegSpecs,
  createBehaviorState,
  stepSpiderBehavior,
  computeLegPose,
  computeDancePoseMetrics,
  computeGroomPoseMetrics,
  computeCursorReactionMetrics
} from '../public/spider/game/spider-rig.mjs';
import {
  createScene,
  stepScene,
  triggerSpiderAction
} from '../public/spider/game/simulation.mjs';

test('computeDancePoseMetrics delivers rapid front-leg semaphore motion and raised abdomen', () => {
  const m1 = computeDancePoseMetrics(0.12, false);
  const m2 = computeDancePoseMetrics(0.25, false);
  const m3 = computeDancePoseMetrics(0.32, false);

  assert.ok(m2.legLiftL > 0.7, `expected high legLiftL at 0.25, got ${m2.legLiftL}`);
  assert.ok(m2.bounceY >= 0);
  assert.ok(m2.abdomenLift >= 0.24, 'expected raised abdomen display during dance');
  assert.ok(
    Math.abs(m1.rapidWaveL - m2.rapidWaveL) > 0.5 || Math.abs(m2.rapidWaveL - m3.rapidWaveL) > 0.5,
    'expected rapid high-frequency front-leg wave changes over short time intervals'
  );
  assert.ok(Math.abs(m1.rapidWaveL - m1.rapidWaveR) > 0.1, 'expected alternating left/right front-leg waves');

  const reduced = computeDancePoseMetrics(0.25, true);
  assert.equal(reduced.rapidWaveL, 0);
  assert.equal(reduced.swayX, 0);
  assert.equal(reduced.abdomenYaw, 0);
});

test('computeGroomPoseMetrics alternates front paws and drives inward brushing posture', () => {
  const g1 = computeGroomPoseMetrics(0.45, 1, false);
  const g2 = computeGroomPoseMetrics(2.05, 1, false);

  assert.equal(g1.activeSide, 1, 'starts grooming preferred right paw');
  assert.equal(g2.activeSide, -1, 'switches smoothly to left paw midway through clip');
  assert.ok(g1.legInward > 0.45, 'pulls groomed front tarsus inward toward pedipalps');
  assert.ok(g1.legLift > 0, 'lifts groomed front tarsus off the substrate');
  assert.ok(Math.abs(g1.headRoll) > 0.08, 'cocks prosoma slightly toward groomed paw');
  assert.equal(Math.sign(g1.headYaw), -Math.sign(g1.activeSide), 'turns eyes gently toward active paw');

  const spec = getLegSpecs('jumper');
  const beh = createBehaviorState();
  beh.groomSide = 1;
  beh.groomPhase = 0.45;
  const idlePose = computeLegPose(spec, spec.hips[0], 1, 0, beh, {species: 'jumper', clip: 'idle', mode: 'awake'}, false);
  const groomActivePose = computeLegPose(spec, spec.hips[0], 1, 0, beh, {species: 'jumper', clip: 'groom', mode: 'awake'}, false);
  const groomBracePose = computeLegPose(spec, spec.hips[0], -1, 0, beh, {species: 'jumper', clip: 'groom', mode: 'awake'}, false);

  assert.ok(groomActivePose.femurPitch > idlePose.femurPitch + 0.15, 'groomed front leg lifts higher than idle');
  assert.ok(groomActivePose.yawDelta > 0.4, 'groomed front leg sweeps inward toward chelicerae');
  assert.ok(Math.abs(groomBracePose.yawDelta) < 0.25, 'opposite front leg braces steadily for balance');

  const gReduced = computeGroomPoseMetrics(2.05, 1, true);
  assert.equal(gReduced.rubCycle, 0);
  assert.equal(gReduced.activeSide, 1);
});

test('triggerSpiderAction supports groom and stepScene holds clip while active', () => {
  const s = createScene();
  const pet = {species: 'jumper', hunger: 75, energy: 80, moodState: 'calm', decor: null};
  s.species = 'jumper';

  const ok = triggerSpiderAction(s, pet, 'groom', 1000);
  assert.equal(ok, true);
  assert.equal(s.clip, 'groom');
  assert.equal(s.activityKind, 'groom');
  assert.ok(s.until > 1000);

  stepScene(s, pet, 50, 2000, () => 0.5);
  assert.equal(s.clip, 'groom', 'clip stays groom while grooming timer is active');

  stepScene(s, pet, 50, 5000, () => 0.5);
  assert.notEqual(s.activityKind, 'groom', 'grooming concludes cleanly after duration');
});

test('computeCursorReactionMetrics tracks 3D cursor with body yaw, head-cocking, and front-leg curiosity wave', () => {
  // Cursor ahead-right and slightly elevated near jumping spider
  const near = computeCursorReactionMetrics({
    species: 'jumper',
    cursorActive: true,
    dx: 1.1,
    dy: 0.75,
    dz: 0.8,
    spiderYaw: 0,
    cursorSpeed: 3.5,
    mode: 'awake',
    clip: 'idle',
    foodPhase: null,
    reduced: false
  });

  assert.equal(near.tracking, true);
  assert.ok(near.attention > 0.7, `expected high attention near cursor, got ${near.attention}`);
  assert.ok(Math.abs(near.targetBodyYaw - Math.atan2(-0.8, 1.1)) < 1e-6, 'body yaw faces cursor in 3D XZ');
  assert.ok(near.headPitch > 0.1, 'looks upward when cursor is elevated');
  assert.ok(Math.abs(near.headRoll) > 0.05, 'cocks head sideways in Salticidae curiosity');
  assert.ok(near.palpExcitement > 0.4, 'drums pedipalps excitedly when cursor is near');
  assert.ok(near.frontLegWave > 0.3, `expected curious front-leg wave near cursor, got ${near.frontLegWave}`);

  // Step behavior with active cursor reaction and verify front leg lifts in curiosity wave
  const spec = getLegSpecs('jumper');
  const beh = createBehaviorState();
  for (let i = 0; i < 20; i++) {
    stepSpiderBehavior(beh, {species: 'jumper', worldX: 0, worldZ: 0, clip: 'idle', mode: 'awake', cursorReaction: near}, 0.03);
  }
  assert.ok(beh.cursorAttention > 0.5);
  assert.ok(beh.cursorWave > 0.25);
  assert.ok(Math.abs(beh.headRoll) > 0.03);

  const wavePose = computeLegPose(spec, spec.hips[0], beh.cursorWaveSide, 0, beh, {species: 'jumper', clip: 'idle', mode: 'awake'}, false);
  const calmBeh = createBehaviorState();
  const restPose = computeLegPose(spec, spec.hips[0], beh.cursorWaveSide, 0, calmBeh, {species: 'jumper', clip: 'idle', mode: 'awake'}, false);
  assert.ok(wavePose.femurPitch > restPose.femurPitch + 0.12, 'front leg reaches up in response to nearby cursor');

  // Suppressed while sleeping, grooming, dancing, or hunting
  for (const blocked of [
    {cursorActive: false},
    {mode: 'sleeping'},
    {clip: 'groom'},
    {clip: 'dance'},
    {foodPhase: 'crouch'}
  ]) {
    const res = computeCursorReactionMetrics({
      species: 'jumper',
      cursorActive: true,
      dx: 1,
      dy: 0.5,
      dz: 0.5,
      ...blocked
    });
    assert.equal(res.tracking, false);
    assert.equal(res.attention, 0);
    assert.equal(res.frontLegWave, 0);
  }
});
