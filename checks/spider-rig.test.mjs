import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getLegSpecs,
  solveArachnidLegIK,
  computeTetrapodPhase,
  createBehaviorState,
  stepSpiderBehavior,
  computeLegPose,
  createFootStepperState,
  stepProceduralFeet,
  solveWorldFootToLegPose
} from '../public/spider/game/spider-rig.mjs';

test('getLegSpecs returns distinct anatomical proportions for all 3 spider species', () => {
  const jumper = getLegSpecs('jumper');
  const weaver = getLegSpecs('weaver');
  const funnel = getLegSpecs('funnel');

  assert.equal(jumper.hips.length, 4);
  assert.equal(weaver.hips.length, 4);
  assert.equal(funnel.hips.length, 4);
  // Orb weaver has noticeably longer front legs I than compact jumping spider
  assert.ok(weaver.hips[0].femur > jumper.hips[0].femur);
  // Funnel spider has longest rear running legs IV
  assert.ok(funnel.hips[3].reach > jumper.hips[3].reach);
  // Jumping spider has thickest stout front legs I
  assert.ok(jumper.hips[0].thickness > weaver.hips[0].thickness);
});

test('solveArachnidLegIK produces knee-high arched femur and downward-reaching tibia/tarsus', () => {
  const ik = solveArachnidLegIK(0.75, -0.34, 0.44, 0.38, 0.28);
  assert.ok(Number.isFinite(ik.femurPitch));
  assert.ok(Number.isFinite(ik.kneeBend));
  assert.ok(Number.isFinite(ik.ankleBend));
  // Femur must arch upward above horizontal (classic arachnid silhouette)
  assert.ok(ik.femurPitch > 0.25, `expected upward femur arch, got ${ik.femurPitch}`);
  // Knee must bend downward (negative) so tibia/tarsus reach the moss
  assert.ok(ik.kneeBend < -0.5, `expected downward knee bend, got ${ik.kneeBend}`);
});

test('computeTetrapodPhase alternates L1/R2/L3/R4 against R1/L2/R3/L4 by PI radians', () => {
  const l0 = computeTetrapodPhase(0, 1, 0);
  const r0 = computeTetrapodPhase(0, -1, 0);
  const r1 = computeTetrapodPhase(0, -1, 1);
  assert.ok(Math.abs(Math.abs(l0 - r0) - Math.PI) < 1e-6);
  // Group A members (L0 and R1) share group offset (differ only by metachronal lag)
  assert.ok(Math.abs(l0 - r1) < 0.5);
});

test('stepSpiderBehavior advances tetrapod gait when moving and triggers idle micro-behaviors when still', () => {
  const beh = createBehaviorState();
  // Simulate walking movement
  stepSpiderBehavior(beh, {species: 'jumper', worldX: 0, worldZ: 0, clip: 'walk'}, 0.05);
  stepSpiderBehavior(beh, {species: 'jumper', worldX: 0.2, worldZ: 0, clip: 'walk'}, 0.05);
  assert.ok(beh.speed > 0.5, 'speed tracks horizontal world motion');
  assert.ok(beh.gaitPhase > 0.3, 'gait phase advances during walk');

  // Simulate standing still until idle timer fires grooming (r = 0.5 => groom for jumper)
  beh.idleTimer = 0.01;
  beh.speed = 0;
  stepSpiderBehavior(
    beh,
    {species: 'jumper', worldX: 0.2, worldZ: 0, clip: 'idle', lookX: 0.5, lookY: -0.2},
    0.05,
    () => 0.5
  );
  assert.equal(beh.idleMode, 'groom');
  assert.ok(beh.headYaw > 0, 'curious jumping spider gazes toward pointer');

  // Compute leg pose during grooming: grooming front leg lifts cleanly above ground
  const spec = getLegSpecs('jumper');
  const groomPose = computeLegPose(spec, spec.hips[0], beh.groomSide, 0, beh, {species: 'jumper', clip: 'idle', mode: 'awake'}, false);
  const restPose = computeLegPose(spec, spec.hips[0], -beh.groomSide, 0, beh, {species: 'jumper', clip: 'idle', mode: 'awake'}, false);
  assert.ok(groomPose.femurPitch > restPose.femurPitch, 'grooming front leg raises higher than resting leg');
});

test('computeLegPose respects reduced motion and handles sleep, pounce, and wrap phases cleanly', () => {
  const beh = createBehaviorState();
  const spec = getLegSpecs('weaver');
  const sleepPose = computeLegPose(spec, spec.hips[0], 1, 0, beh, {species: 'weaver', mode: 'sleeping', clip: 'sleep'}, true);
  const pouncePose = computeLegPose(spec, spec.hips[0], 1, 0, beh, {species: 'jumper', mode: 'awake', clip: 'jump', jump: 55}, false);
  assert.ok(Number.isFinite(sleepPose.femurPitch) && Number.isFinite(pouncePose.femurPitch));
  assert.ok(pouncePose.kneeBend > sleepPose.kneeBend, 'pouncing front legs extend outward while sleeping legs fold tightly');
  assert.ok(pouncePose.yawDelta > sleepPose.yawDelta, 'pouncing front legs reach further forward than tucked sleeping legs');
});

test('stepProceduralFeet locks planted feet, steps in tetrapod groups over bumps, and fits body slope', () => {
  const stepper = createFootStepperState();
  // Uphill terrain sloping smoothly upward toward +X plus a raised rock ridge in the path
  const uphillTerrain = (x, z) => 0.2 + x * 0.24 + z * 0.14 + (Math.abs(x - 0.5) < 0.25 ? 0.18 : 0);

  // Frame 0: snap all 8 feet onto uneven slope
  stepProceduralFeet(
    stepper,
    {species: 'jumper', bodyPos: {x: 0, y: uphillTerrain(0, 0), z: 0}, bodyYaw: 0, visualScale: 1, surfaceHeightFn: uphillTerrain},
    0.016
  );
  assert.equal(stepper.feet.length, 8);
  assert.ok(stepper.bodyPitch > 0.02, `body should pitch nose-up on +X uphill slope, got ${stepper.bodyPitch}`);
  assert.ok(stepper.bodyRoll < -0.01, `body should roll toward higher +Z right slope, got ${stepper.bodyRoll}`);

  // Walk smoothly forward along +X across uneven surface and verify tetrapod stepping & obstacle clearance
  let sawSteppingFoot = false;
  let sawClearanceAboveGround = false;
  for (let step = 1; step <= 45; step++) {
    const x = step * 0.032;
    stepProceduralFeet(
      stepper,
      {species: 'jumper', bodyPos: {x, y: uphillTerrain(x, 0), z: 0}, bodyYaw: 0, visualScale: 1, surfaceHeightFn: uphillTerrain},
      0.03
    );
    const active0 = stepper.feet.filter((f) => f.group === 0 && f.stepProgress < 1).length;
    const active1 = stepper.feet.filter((f) => f.group === 1 && f.stepProgress < 1).length;
    // Never lift all 8 feet simultaneously: at least one tetrapod group keeps contact!
    assert.ok(active0 + active1 < 8, 'spider must never lift all 8 feet off terrain at once');
    if (active0 > 0 || active1 > 0) sawSteppingFoot = true;
    for (const f of stepper.feet) {
      if (f.stepProgress > 0.2 && f.stepProgress < 0.8) {
        if (f.worldY > uphillTerrain(f.worldX, f.worldZ) + 0.05) sawClearanceAboveGround = true;
      }
    }
  }
  assert.ok(sawSteppingFoot, 'walking across terrain must trigger procedural foot stepping');
  assert.ok(sawClearanceAboveGround, 'stepping foot arc must lift cleanly above intermediate terrain');
});

test('solveWorldFootToLegPose adapts femur pitch upward when a single foot steps onto a raised pebble', () => {
  const spec = getLegSpecs('funnel');
  const legSpec = spec.hips[0];
  const bodyPos = {x: 0, y: 0.2, z: 0};
  const lowPose = solveWorldFootToLegPose(spec, legSpec, 1, {x: 0.9, y: 0.2, z: 0.75}, bodyPos, 0, 0, 0, 0, 1);
  const highPebblePose = solveWorldFootToLegPose(spec, legSpec, 1, {x: 0.9, y: 0.44, z: 0.75}, bodyPos, 0, 0, 0, 0, 1);
  assert.ok(
    highPebblePose.femurPitch > lowPose.femurPitch + 0.12,
    'foot resting on elevated pebble must arch femur noticeably higher than flat ground'
  );
});
