import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MAX_MOLTS,
  MOLT_THRESHOLDS,
  BASE_SPIDER_SCALE,
  normalizeMoltData,
  computeSpiderGrowthScale,
  getMoltStatus,
  applyMoltFeeding
} from '../public/spider/game/molt.mjs';
import {Se, Ce, Te, Ee} from '../public/spider/game/store.mjs';

test('normalizeMoltData safely initializes missing or corrupted legacy molt fields', () => {
  const legacy = {name: 'Пиксель', xp: 40};
  normalizeMoltData(legacy);
  assert.equal(legacy.molts, 0);
  assert.equal(legacy.moltFood, 0);
  assert.equal(legacy.lastMoltAt, 0);

  const clamped = {molts: 99, moltFood: -15, lastMoltAt: NaN};
  normalizeMoltData(clamped);
  assert.equal(clamped.molts, MAX_MOLTS);
  assert.equal(clamped.moltFood, 0);
  assert.equal(clamped.lastMoltAt, 0);
});

test('applyMoltFeeding advances nutrition, triggers molts at thresholds, and caps cleanly at MAX_MOLTS', () => {
  const pet = {molts: 0, moltFood: 0, lastMoltAt: 0, stage: 0};
  const now = 1_750_000_000_000;

  // First meal (worm = 8 nutrition) builds progress toward 1st molt (10)
  const meal1 = applyMoltFeeding(pet, 8, now);
  assert.equal(meal1.molted, false);
  assert.equal(pet.molts, 0);
  assert.equal(pet.moltFood, 8);
  assert.equal(meal1.moltProgress, 80);
  assert.equal(meal1.moltRemaining, 2);

  // Second meal (fly = 4 nutrition -> total 12 >= 10) triggers 1st molt!
  const meal2 = applyMoltFeeding(pet, 4, now + 6000);
  assert.equal(meal2.molted, true);
  assert.equal(meal2.moltsGained, 1);
  assert.equal(pet.molts, 1);
  assert.equal(pet.lastMoltAt, now + 6000);
  assert.equal(meal2.nextThreshold, MOLT_THRESHOLDS[1]);

  // Feed far beyond final threshold -> caps cleanly at MAX_MOLTS
  const maxed = applyMoltFeeding(pet, 500, now + 12000);
  assert.equal(maxed.molted, true);
  assert.equal(pet.molts, MAX_MOLTS);
  assert.equal(maxed.nextThreshold, null);
  assert.equal(maxed.moltProgress, 100);
  assert.equal(maxed.moltRemaining, 0);

  // Further feeding after max molts does not overflow MAX_MOLTS
  const extra = applyMoltFeeding(pet, 8, now + 18000);
  assert.equal(extra.molted, false);
  assert.equal(pet.molts, MAX_MOLTS);
});

test('computeSpiderGrowthScale increases monotonically with meals and noticeably with each molt', () => {
  const s0 = computeSpiderGrowthScale({molts: 0, moltFood: 0, stage: 0});
  const sMid = computeSpiderGrowthScale({molts: 0, moltFood: 8, stage: 0});
  const s1 = computeSpiderGrowthScale({molts: 1, moltFood: 10, stage: 0});
  const s4 = computeSpiderGrowthScale({molts: 4, moltFood: 52, stage: 1});
  const s8 = computeSpiderGrowthScale({molts: 8, moltFood: 148, stage: 3});

  assert.equal(s0, BASE_SPIDER_SCALE);
  assert.ok(sMid > s0, 'pre-molt meal should gently increase spider scale');
  assert.ok(s1 > sMid + 0.04, 'completing a molt should visibly step up spider size');
  assert.ok(s4 > s1 + 0.2, 'multiple molts should substantially enlarge spider');
  assert.ok(s8 > s4 && s8 <= 1.38, 'max molt & stage should remain bounded inside terrarium');

  const status0 = getMoltStatus({molts: 0, moltFood: 0, stage: 0});
  const status1 = getMoltStatus({molts: 1, moltFood: 12, stage: 0});
  assert.equal(status0.sizePercent, 100);
  assert.ok(status1.sizePercent >= 110, 'sizePercent should reflect clear growth after molt');
});

test('store eat action integrates molting without mutating legacy saves or breaking xp progression', () => {
  const start = 1_750_000_000_000;
  let pet = Ce(Se(start, 'UTC'), start);
  assert.equal(pet.molts, 0);
  assert.equal(pet.moltFood, 0);

  // 1st hunt: worm (+8 growth)
  let res = Ee(pet, {action: 'feed', food: 'worm', x: 640, y: 540}, start + 10_000);
  res = Ee(res.pet, {action: 'eat'}, start + 14_000);
  pet = res.pet;
  assert.equal(pet.xp, 8);
  assert.equal(pet.molts, 0);
  assert.equal(pet.moltFood, 8);

  // 2nd hunt: fly (+4 growth -> total 12 >= 10 -> triggers Molt #1!)
  res = Ee(pet, {action: 'feed', food: 'fly', x: 700, y: 540}, start + 25_000);
  res = Ee(res.pet, {action: 'eat'}, start + 29_000);
  pet = res.pet;
  assert.equal(pet.xp, 12);
  assert.equal(pet.molts, 1);
  assert.equal(pet.moltFood, 12);
  assert.match(res.message, /Линька/i, 'toast message should celebrate completed molt');

  const view = Te(pet, start + 30_000);
  assert.equal(view.molts, 1);
  assert.equal(view.maxMolts, MAX_MOLTS);
  assert.ok(view.sizeScale > BASE_SPIDER_SCALE + 0.06);
  assert.ok(view.sizePercent >= 111);
});
