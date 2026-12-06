import test from 'node:test';
import assert from 'node:assert/strict';

import {
  BUG_SHOP_PRICES,
  DECOR_SHOP_COSTS,
  MORPH_SHOP_COSTS,
  ACHIEVEMENTS,
  buildDailyQuests,
  normalizeTamagotchi,
  applyPassiveTamagotchiDecay,
  computeMicroclimate,
  computeOverallHealth,
  getTamagotchiSummary
} from '../public/spider/game/tamagotchi.mjs';
import {Se, Ce, Ee, Te} from '../public/spider/game/store.mjs';
import {
  SPIDER_MORPHS,
  FRAME_STYLES,
  getFrameStyle3D,
  createMistSystem,
  spawnMistShower,
  stepMist
} from '../public/spider/game/terrarium-custom.mjs';
import {
  computeDrinkPoseMetrics,
  computeBaskPoseMetrics,
  computeThreatPoseMetrics,
  computeSpinHappyMetrics,
  computeLegPose,
  createBehaviorState,
  getLegSpecs
} from '../public/spider/game/spider-rig.mjs';
import {
  createScene,
  stepScene,
  triggerSpiderAction,
  startFireflyGame,
  catchFireflyTarget,
  stopFireflyGame
} from '../public/spider/game/simulation.mjs';
import {CAMERA_PRESETS, CAMERA_BOUNDS} from '../public/spider/game/terrarium3d-math.mjs';

test('tamagotchi vitals decay, microclimate, health, and mist/clean/lamp actions work end-to-end', () => {
  const now = Date.UTC(2026, 6, 15, 10, 0, 0);
  const pet = Ce(Se(now, 'UTC'), now);

  assert.equal(pet.hydration, 78);
  assert.equal(pet.cleanliness, 88);
  assert.equal(pet.lampOn, false);
  assert.equal(pet.dewdrops, 28);
  assert.equal(pet.dailyQuests.length, 3);

  // Passive decay over 2 days lowers hydration & cleanliness
  const after2Days = Ce(pet, now + 2 * 86400000);
  assert.ok(after2Days.hydration < pet.hydration);
  assert.ok(after2Days.cleanliness < pet.cleanliness);

  // Microclimate responds to lampOn and lighting
  const cool = computeMicroclimate({...after2Days, lighting: 'night', lampOn: false});
  const warm = computeMicroclimate({...after2Days, lighting: 'day', lampOn: true});
  assert.ok(warm.tempC > cool.tempC + 4);

  // Mist restores hydration & awards Dewdrops
  const mistRes = Ee(after2Days, {action: 'mist'}, now + 2 * 86400000 + 1000);
  assert.ok(mistRes.pet.hydration > after2Days.hydration);
  assert.ok(mistRes.pet.dewdrops > after2Days.dewdrops);
  assert.equal(mistRes.pet.stats.mists, 1);

  // Clean restores cleanliness to 100
  const cleanRes = Ee(mistRes.pet, {action: 'clean'}, now + 2 * 86400000 + 2000);
  assert.equal(cleanRes.pet.cleanliness, 100);
  assert.equal(cleanRes.pet.stats.cleans, 1);

  // Heat lamp toggle persists
  const lampRes = Ee(cleanRes.pet, {action: 'lamp'}, now + 2 * 86400000 + 3000);
  assert.equal(lampRes.pet.lampOn, true);

  const summary = getTamagotchiSummary(lampRes.pet);
  assert.equal(summary.cleanliness, 100);
  assert.equal(summary.litterCount, 0);
  assert.equal(summary.health, computeOverallHealth(lampRes.pet));
});

test('dewdrop shop buys bugs, unlocks morphs and decor, and claims daily quests & achievements', () => {
  const now = Date.UTC(2026, 6, 15, 12, 0, 0);
  let pet = Ce(Se(now, 'UTC'), now);
  pet.dewdrops = 120;

  // Buy crickets
  const beforeCrickets = pet.inventory.cricket;
  const buyRes = Ee(pet, {action: 'buy_bug', food: 'cricket'}, now + 1000);
  assert.equal(buyRes.pet.inventory.cricket, beforeCrickets + BUG_SHOP_PRICES.cricket.qty);
  assert.equal(buyRes.pet.dewdrops, 120 - BUG_SHOP_PRICES.cricket.cost);
  pet = buyRes.pet;

  // Unlock royal morph
  const morphRes = Ee(pet, {action: 'unlock_morph', morph: 'royal'}, now + 2000);
  assert.ok(morphRes.pet.unlockedMorphs.includes('royal'));
  assert.equal(morphRes.pet.decor.morph, 'royal');
  assert.equal(morphRes.pet.dewdrops, pet.dewdrops - MORPH_SHOP_COSTS.royal);
  pet = morphRes.pet;

  // Unlock lantern decor
  const decorRes = Ee(pet, {action: 'unlock_decor', prop: 'lantern'}, now + 3000);
  assert.ok(decorRes.pet.unlockedDecor.includes('lantern'));
  assert.equal(decorRes.pet.decor.props.lantern, true);
  assert.equal(decorRes.pet.dewdrops, pet.dewdrops - DECOR_SHOP_COSTS.lantern);
  pet = decorRes.pet;

  // Complete a feed cycle -> completes daily 'feed' quest & unlocks 'first_hunt' achievement
  const feedRes = Ee(pet, {action: 'feed', food: 'fly'}, now + 6000);
  const eatRes = Ee(feedRes.pet, {action: 'eat'}, now + 12000);
  assert.ok(eatRes.pet.achievements.includes('first_hunt'));
  const feedQuest = eatRes.pet.dailyQuests.find((q) => q.id === 'feed');
  assert.equal(feedQuest.progress, 1);

  const beforeClaimDew = eatRes.pet.dewdrops;
  const claimRes = Ee(eatRes.pet, {action: 'claim_quest', questId: 'feed'}, now + 13000);
  assert.equal(claimRes.pet.dailyQuests.find((q) => q.id === 'feed').claimed, true);
  assert.equal(claimRes.pet.dewdrops, beforeClaimDew + feedQuest.rewardDew);

  // Mini-game reward grants Dewdrops, records best score, and unlocks firefly_pro at 5+
  const miniRes = Ee(claimRes.pet, {action: 'minigame_reward', score: 6}, now + 14000);
  assert.equal(miniRes.pet.stats.bestMiniScore, 6);
  assert.ok(miniRes.pet.achievements.includes('firefly_pro'));

  const view = Te(miniRes.pet, now + 14000);
  assert.equal(view.achievementList.length, ACHIEVEMENTS.length);
  assert.equal(buildDailyQuests('2026-07-15').length, 3);
});

test('new spider animations (drink, bask, threat, spin_happy), mist droplets, morphs, frames, and macro camera', () => {
  assert.equal(SPIDER_MORPHS.length, 4);
  assert.equal(FRAME_STYLES.length, 4);
  assert.ok(getFrameStyle3D('brass').metalness > getFrameStyle3D('walnut').metalness);
  assert.ok(CAMERA_PRESETS.macro && CAMERA_PRESETS.macro.distance >= CAMERA_BOUNDS.minDistance);

  // Mist shower particle simulation
  const mist = createMistSystem();
  assert.equal(spawnMistShower(mist, 42), 42);
  assert.ok(stepMist(mist, 0.05) > 0);
  assert.ok(mist.activeCount > 0);
  for (let i = 0; i < 80; i++) stepMist(mist, 0.05);
  assert.equal(mist.activeCount, 0);

  // Pure pose metrics for new animations
  assert.ok(computeDrinkPoseMetrics(0.3).pitch < -0.1);
  assert.ok(computeBaskPoseMetrics(0.4).bodySink < 0 && computeBaskPoseMetrics(0.4).spread > 1.0);
  assert.ok(computeThreatPoseMetrics(0.35).raiseI > 0.4 && computeThreatPoseMetrics(0.35).rearPitch > 0.3);
  assert.ok(Math.abs(computeSpinHappyMetrics(0.5).spinYaw) > 1.0);

  // Leg poses stay finite and responsive
  const beh = createBehaviorState();
  beh.drinkPhase = 0.4;
  beh.baskPhase = 0.4;
  beh.threatPhase = 0.4;
  beh.spinPhase = 0.4;
  const spec = getLegSpecs('jumper');
  for (const clip of ['drink', 'bask', 'threat', 'spin_happy']) {
    const pose = computeLegPose(spec, spec.hips[0], 1, 0, beh, {species: 'jumper', clip, mode: 'awake'}, false);
    assert.ok(Number.isFinite(pose.femurPitch) && Number.isFinite(pose.yawDelta));
  }

  // Triggering explicit animations & Firefly Chase mini-game in simulation
  const scene = createScene();
  const pet = {species: 'jumper', biome: 'forest', hunger: 80, energy: 90, moodState: 'joyful', decor: {props: {waterdish: true}}};
  assert.equal(triggerSpiderAction(scene, pet, 'threat', 1000), true);
  assert.equal(scene.clip, 'threat');
  assert.equal(triggerSpiderAction(scene, pet, 'spin_happy', 2000), true);
  assert.equal(scene.clip, 'spin_happy');
  assert.equal(triggerSpiderAction(scene, pet, 'drink', 3000), true);
  assert.equal(scene.activityKind, 'drink');

  // Firefly mini-game start, catch, timeout end
  assert.equal(startFireflyGame(scene, 5000), true);
  assert.equal(scene.minigame.active, true);
  assert.equal(catchFireflyTarget(scene, 6000), 1);
  assert.equal(scene.minigame.score, 1);
  const events = stepScene(scene, pet, 50, 26000);
  assert.ok(events.includes('minigame_end'));
  assert.equal(scene.minigame.active, false);
  assert.equal(scene.minigame.score, 1);

  // Stop helper
  startFireflyGame(scene, 30000);
  catchFireflyTarget(scene, 31000);
  assert.equal(stopFireflyGame(scene), 1);
  assert.equal(scene.minigame.active, false);
});
