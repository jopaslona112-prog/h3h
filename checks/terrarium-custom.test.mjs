import test from 'node:test';
import assert from 'node:assert/strict';

import {
  SHELTER_STYLES,
  SUBSTRATE_STYLES,
  DECOR_PROPS,
  DEFAULT_DECOR,
  SHELTER_POS,
  FUNNEL_PIT_POS,
  normalizeDecor,
  applyDecorPatch,
  getSubstrate3DStyle,
  getTerrariumObstacles,
  resolveSpiderWorldPosition,
  clampFootWorldPosition,
  clampSimPointSafe,
  createDigDirtSystem,
  spawnDigDirtBurst,
  stepDigDirt
} from '../public/spider/game/terrarium-custom.mjs';

import {surfaceHeightAt, WORLD} from '../public/spider/game/terrarium3d-math.mjs';
import {
  computeDancePoseMetrics,
  computeDigPoseMetrics,
  computeLegPose,
  createBehaviorState,
  getLegSpecs
} from '../public/spider/game/spider-rig.mjs';
import {createScene, stepScene, triggerSpiderActivity} from '../public/spider/game/simulation.mjs';
import {Ae, je} from '../public/spider/game/store.mjs';

function makeLocalStorageMock() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => {
      map.set(k, String(v));
    },
    removeItem: (k) => {
      map.delete(k);
    },
    clear: () => map.clear()
  };
}

test('decor normalization, patching, and substrate styling', () => {
  const def = normalizeDecor(null);
  assert.equal(def.shelter, 'cave');
  assert.equal(def.substrate, 'moss');
  assert.equal(def.props.mushrooms, true);
  assert.equal(def.props.crystals, false);

  const invalid = normalizeDecor({shelter: 'castle', substrate: 'lava', props: {crystals: 'yes'}});
  assert.deepEqual(invalid, DEFAULT_DECOR);

  const patched = applyDecorPatch(def, {shelter: 'roots', substrate: 'bark', prop: 'crystals'});
  assert.equal(patched.shelter, 'roots');
  assert.equal(patched.substrate, 'bark');
  assert.equal(patched.props.crystals, true);
  // Toggling again turns crystals off
  const toggled = applyDecorPatch(patched, {prop: 'crystals'});
  assert.equal(toggled.props.crystals, false);

  assert.equal(SHELTER_STYLES.length, 3);
  assert.equal(SUBSTRATE_STYLES.length, 3);
  assert.equal(DECOR_PROPS.length, 10);

  const morphPatched = applyDecorPatch(patched, {morph: 'royal', frame: 'brass', prop: 'lantern'});
  assert.equal(morphPatched.morph, 'royal');
  assert.equal(morphPatched.frame, 'brass');
  assert.equal(morphPatched.props.lantern, true);

  const barkStyle = getSubstrate3DStyle('bark', 'forest', 'day');
  assert.equal(barkStyle.showBarkChips, true);
  assert.equal(barkStyle.showExtraPebbles, false);

  const pebbleStyle = getSubstrate3DStyle('pebble', 'amber', 'night');
  assert.equal(pebbleStyle.showExtraPebbles, true);
});

test('store decor action persists customization and migrates legacy saves', async () => {
  const prevStorage = globalThis.localStorage;
  globalThis.localStorage = makeLocalStorageMock();
  try {
    const initial = await Ae();
    assert.deepEqual(initial.pet.decor, DEFAULT_DECOR);

    const res1 = await je({action: 'decor', shelter: 'burrow'});
    assert.equal(res1.pet.decor.shelter, 'burrow');

    const res2 = await je({action: 'decor', substrate: 'pebble', prop: 'crystals', enabled: true});
    assert.equal(res2.pet.decor.substrate, 'pebble');
    assert.equal(res2.pet.decor.props.crystals, true);

    const reloaded = await Ae();
    assert.equal(reloaded.pet.decor.shelter, 'burrow');
    assert.equal(reloaded.pet.decor.substrate, 'pebble');
    assert.equal(reloaded.pet.decor.props.crystals, true);
  } finally {
    globalThis.localStorage = prevStorage;
  }
});

test('anti-clipping solver pushes spider bodies and IK feet outside all solid obstacles and glass walls', () => {
  const decor = applyDecorPatch(DEFAULT_DECOR, {
    props: {crystals: true, cairn: true, driftwood: true, mushrooms: true}
  });
  const obstacles = getTerrariumObstacles(decor);
  assert.ok(obstacles.some((o) => o.id === 'decor-crystals'));
  assert.ok(obstacles.some((o) => o.id === 'decor-cairn'));
  assert.ok(obstacles.some((o) => o.id === 'shelter-core'));

  // Test body resolution directly inside every interior solid prop
  for (const obs of obstacles.filter((o) => o.kind === 'prop' || o.kind === 'driftwood')) {
    const resolved = resolveSpiderWorldPosition(obs.x, obs.z, 0.52, obstacles, {allowShelterEntry: false});
    const dist = Math.hypot(resolved.x - obs.x, resolved.z - obs.z);
    assert.ok(
      dist >= obs.r + 0.45,
      `Expected spider pushed outside ${obs.id} (dist=${dist.toFixed(3)}, min=${(obs.r + 0.52).toFixed(3)})`
    );
    assert.ok(Math.abs(resolved.x) <= WORLD.width * 0.5 - 0.55);
    assert.ok(Math.abs(resolved.z) <= WORLD.depth * 0.5 - 0.55);
  }

  // Test going-home shelter entry allows cave doorway while still rejecting deep rear walls
  const entering = resolveSpiderWorldPosition(SHELTER_POS.x + 0.7, SHELTER_POS.z + 0.35, 0.5, obstacles, {
    allowShelterEntry: true
  });
  assert.ok(entering.x < -2.6, 'Spider entering shelter should be allowed into the doorway');

  // Test IK foot clamping pushes feet outside solid props AND keeps Y >= terrain surface
  const crystal = obstacles.find((o) => o.id === 'decor-crystals');
  const clampedFoot = clampFootWorldPosition(
    crystal.x + 0.05,
    -5.0,
    crystal.z - 0.04,
    obstacles,
    surfaceHeightAt
  );
  const footDist = Math.hypot(clampedFoot.x - crystal.x, clampedFoot.z - crystal.z);
  assert.ok(footDist >= crystal.r + 0.07);
  const groundY = surfaceHeightAt(clampedFoot.x, clampedFoot.z);
  assert.ok(clampedFoot.y >= groundY - 0.001);

  // Test 2D sim point safe clamp rejects points deep inside cave or boulders
  const safeSim = clampSimPointSafe(105, 540, 'jumper', decor, {allowShelterEntry: false});
  assert.ok(Number.isFinite(safeSim.x) && Number.isFinite(safeSim.y));
  assert.ok(safeSim.x > 250, 'Sim point inside shelter should be pushed outward');
});

test('dance and dig animations produce realistic pose metrics and leg motions', () => {
  const dance = computeDancePoseMetrics(0.25);
  assert.ok(dance.legLiftL > 0.7, 'Jumper courtship dance must raise front leg I high');
  assert.ok(dance.bounceY >= 0);

  const dig = computeDigPoseMetrics(0.25);
  assert.ok(dig.pitch < -0.1, 'Funnel digging should pitch prosoma downward into soil');
  assert.ok(dig.bodySink < 0, 'Funnel digging should sink spider slightly into burrow rim');

  const behavior = createBehaviorState();
  behavior.dancePhase = 0.25;
  behavior.digPhase = 0.25;
  const jumperSpec = getLegSpecs('jumper');
  const dancePose = computeLegPose(
    jumperSpec,
    jumperSpec.hips[0],
    1,
    0,
    behavior,
    {species: 'jumper', clip: 'dance', mode: 'awake'},
    false
  );
  const idlePose = computeLegPose(
    jumperSpec,
    jumperSpec.hips[0],
    1,
    0,
    behavior,
    {species: 'jumper', clip: 'idle', mode: 'awake'},
    false
  );
  assert.ok(dancePose.femurPitch > idlePose.femurPitch + 0.2, 'Dance front leg pitch should significantly exceed idle');

  const funnelSpec = getLegSpecs('funnel');
  const digPose = computeLegPose(
    funnelSpec,
    funnelSpec.hips[0],
    1,
    0,
    behavior,
    {species: 'funnel', clip: 'dig', mode: 'awake'},
    false
  );
  assert.ok(Number.isFinite(digPose.yawDelta) && Number.isFinite(digPose.femurPitch));
});

test('dig dirt particle system bursts, animates under gravity, and settles cleanly', () => {
  const sys = createDigDirtSystem();
  assert.equal(sys.activeCount, 0);

  const spawned = spawnDigDirtBurst(sys, {x: FUNNEL_PIT_POS.x, y: 0.2, z: FUNNEL_PIT_POS.z}, 0.2, 12);
  assert.equal(spawned, 12);

  let moved = false;
  for (let i = 0; i < 12; i++) {
    stepDigDirt(sys, 0.04, surfaceHeightAt);
    if (sys.activeCount > 0 && sys.particles.some((p) => p.active && p.age > 0.2)) moved = true;
  }
  assert.equal(moved, true);

  for (let i = 0; i < 60; i++) {
    stepDigDirt(sys, 0.05, surfaceHeightAt);
  }
  assert.equal(sys.activeCount, 0, 'All soil particles should expire cleanly');
});

test('well-fed autonomous activity and explicit special moves work for all 3 species', () => {
  // 1. Jumping spider: triggerSpiderActivity -> dance
  const jumperPet = {species: 'jumper', biome: 'forest', hunger: 85, energy: 90, moodState: 'joyful', decor: DEFAULT_DECOR};
  const jumperScene = createScene();
  let t = 1000;
  assert.equal(triggerSpiderActivity(jumperScene, jumperPet, t), true);
  assert.equal(jumperScene.clip, 'dance');
  assert.equal(jumperScene.activityKind, 'dance');

  // Verify well-fed jumper autonomously explores/dances without hunger hiding
  const sAuto = createScene();
  sAuto.nextMove = 100;
  sAuto.until = 0;
  const seenClips = new Set();
  for (let i = 0; i < 240; i++) {
    t += 80;
    stepScene(sAuto, jumperPet, 80, t);
    seenClips.add(sAuto.clip);
  }
  assert.equal(sAuto.hiding, false);
  assert.ok(seenClips.has('walk') || seenClips.has('dance') || seenClips.has('stretch'));

  // 2. Funnel spider: triggerSpiderActivity -> dig at earthen burrow
  const funnelPet = {species: 'funnel', biome: 'amber', hunger: 82, energy: 88, moodState: 'calm', decor: DEFAULT_DECOR};
  const funnelScene = createScene();
  funnelScene.x = 340;
  funnelScene.y = 550;
  t = 2000;
  assert.equal(triggerSpiderActivity(funnelScene, funnelPet, t), true);
  assert.equal(funnelScene.activityKind, 'dig');
  let sawDigClip = funnelScene.clip === 'dig';
  for (let i = 0; i < 60; i++) {
    t += 60;
    stepScene(funnelScene, funnelPet, 60, t);
    if (funnelScene.clip === 'dig') sawDigClip = true;
  }
  assert.equal(sawDigClip, true, 'Funnel spider must reach burrow and enter dig animation');

  // 3. Orb-weaver: triggerSpiderActivity -> stretch / web patrol
  const weaverPet = {species: 'weaver', biome: 'moon', hunger: 80, energy: 85, moodState: 'calm', decor: DEFAULT_DECOR};
  const weaverScene = createScene();
  t = 3000;
  assert.equal(triggerSpiderActivity(weaverScene, weaverPet, t), true);
  assert.equal(weaverScene.activityKind, 'stretch');
  stepScene(weaverScene, weaverPet, 60, t + 60);
  assert.ok(weaverScene.web > 0, 'Orb-weaver keeps its aerial orb web');
});
