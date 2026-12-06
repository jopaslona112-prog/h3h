import test from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeMoodData,
  applyPassiveMoodDecay,
  applyMoodEvent,
  getMoodStatus
} from '../public/spider/game/mood.mjs';
import {Se, Ce, Te, Ee} from '../public/spider/game/store.mjs';
import {createScene, stepScene} from '../public/spider/game/simulation.mjs';

test('normalizeMoodData initializes legacy saves safely and clamps invalid mood values', () => {
  const now = 1_750_000_000_000;
  const legacy = {name: 'Пиксель', hunger: 56, trust: 25, born: now - 3600_000, updated: now};
  normalizeMoodData(legacy, now);
  assert.ok(legacy.mood >= 24 && legacy.mood <= 80);
  assert.equal(legacy.huntStreak, 0);
  assert.deepEqual(legacy.interactionLog, []);

  const broken = {mood: 250, huntStreak: -4, interactionLog: ['bad', -1, now - 1000]};
  normalizeMoodData(broken, now);
  assert.equal(broken.mood, 100);
  assert.equal(broken.huntStreak, 0);
  assert.equal(broken.interactionLog.length, 1);
});

test('frequent interaction and successful hunting elevate mood into joyful state', () => {
  const start = 1_750_000_000_000;
  let pet = Ce(Se(start, 'UTC'), start);
  const initialView = Te(pet, start);
  assert.equal(initialView.moodState, 'calm');

  // Pet and play frequently within active interaction window
  pet = Ee(pet, {action: 'pet'}, start + 10_000).pet;
  pet = Ee(pet, {action: 'play'}, start + 25_000).pet;

  // Successful hunt & eat builds huntStreak and pushes spider into joyful state
  pet = Ee(pet, {action: 'feed', food: 'worm', x: 700, y: 540}, start + 40_000).pet;
  const ate = Ee(pet, {action: 'eat'}, start + 46_000);
  pet = ate.pet;

  const happyView = Te(pet, start + 47_000);
  assert.equal(happyView.moodState, 'joyful');
  assert.ok(happyView.moodScore >= 76, `expected joyful score >= 76, got ${happyView.moodScore}`);
  assert.equal(happyView.huntStreak, 1);
  assert.equal(happyView.shouldHide, false);
});

test('long time without feeding decays mood and triggers hiding state in simulation', () => {
  const start = 1_750_000_000_000;
  const pet = Ce(Se(start - 20 * 3_600_000, 'UTC'), start - 20 * 3_600_000);
  pet.hunger = 18;
  pet.mood = 30;
  pet.lastMealAt = start - 14 * 3_600_000;
  pet.lastInteractionAt = start - 12 * 3_600_000;
  pet.updated = start - 10 * 3_600_000;

  const decayed = Ce(pet, start);
  const view = Te(decayed, start);
  assert.equal(view.moodState, 'hiding');
  assert.equal(view.shouldHide, true);
  assert.ok(view.moodScore < 24);

  // Step simulation without prey -> spider retreats to wooden shelter and hides
  const scene = createScene();
  for (let t = 0; t < 8000; t += 40) {
    stepScene(scene, view, 40, t, () => 0.5);
  }
  assert.equal(scene.hiding, true, 'unfed spider should retreat into shelter');
  assert.equal(scene.clip, 'hide');
  assert.ok(scene.x <= 230, `expected spider near shelter doorway (<= 230), got ${scene.x}`);
  assert.match(scene.activity, /укрытии/i);
});

test('joyful spider explores faster and more frequently than calm or shy spider', () => {
  const start = 1_750_000_000_000;
  const basePet = Te(Ce(Se(start, 'UTC'), start), start);

  const joyfulPet = {...basePet, moodState: 'joyful', moodScore: 90, shouldHide: false};
  const shyPet = {...basePet, moodState: 'shy', moodScore: 32, shouldHide: false};

  const sJoy = createScene();
  const sShy = createScene();
  sJoy.species = sShy.species = 'jumper';
  sJoy.x = sShy.x = 400;
  sJoy.target = sShy.target = 700;

  stepScene(sJoy, joyfulPet, 80, 1000, () => 0.5);
  stepScene(sShy, shyPet, 80, 1000, () => 0.5);

  assert.ok(sJoy.x > sShy.x, `joyful spider (${sJoy.x}) should travel faster than shy spider (${sShy.x})`);
});

test('applyPassiveMoodDecay resets huntStreak after prolonged neglect without dropping below 0', () => {
  const now = 1_750_000_000_000;
  const pet = {
    mood: 60,
    hunger: 20,
    huntStreak: 4,
    lastMealAt: now - 15 * 3_600_000,
    lastInteractionAt: now - 15 * 3_600_000,
    interactionLog: [now - 15 * 3_600_000]
  };
  applyPassiveMoodDecay(pet, 12 * 3_600_000, now);
  assert.ok(pet.mood >= 0 && pet.mood < 25);
  assert.equal(pet.huntStreak, 0);
  assert.equal(pet.interactionLog.length, 0);
  const status = getMoodStatus(pet, now);
  assert.equal(status.state, 'hiding');

  // Interactive care begins lifting mood right away
  const lifted = applyMoodEvent(pet, 'pet', now + 1000);
  assert.ok(lifted.score > status.score);
});
