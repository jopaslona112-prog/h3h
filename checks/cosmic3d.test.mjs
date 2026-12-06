import assert from 'node:assert/strict';
import {CosmicWorld, delta, length} from '../public/cosmic/engine.mjs';
import {initialState, validateState, SaveService} from '../public/cosmic/state.mjs';
import {QUESTS, WORLD, SKILLS, ENEMIES, COSMETICS, SAVE_VERSION} from '../public/cosmic/config.mjs';
function random(seed = 17) { return () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }; }
const create = (data = initialState()) => new CosmicWorld(data, random());
const advance = (g, seconds, input = {}) => { for (let i = 0; i < seconds * 60; i++) { g.update(1 / 60, input); g.drainEvents(); } };
const orb = (g, event = false) => ({value: 3, event, position: {...g.player.position}, phase: 0});

const g = create(); g.start();
assert.equal(g.data.level, 1); assert.ok(g.orbs.some(o => o.position.y > 10) && g.orbs.some(o => o.position.y < -10));
assert.ok(g.orbs.some(o => o.kind === 'heart') && g.orbs.some(o => o.kind === 'dna'));
for (let i = 0; i < 40; i++) g.collect(orb(g));
assert.ok(g.data.level >= 3); assert.ok(g.size > g.minSize);
assert.equal(g.claimQuest('first_light'), true); assert.equal(g.claimQuest('grow'), true); assert.equal(g.data.questCurrency, 50);
assert.equal(g.claimQuest('first_light'), false); assert.equal(g.data.questCurrency, 50);
assert.equal(g.buyCosmetic('violet'), true); assert.equal(g.data.equipped.skin, 'violet'); assert.equal(g.data.questCurrency, 15);
assert.equal(g.buyCosmetic('avatar'), false); assert.ok(!COSMETICS.some(c => c.id === 'avatar'));
assert.equal(g.buyCosmetic('moon'), false);
const magnet = g.magnet; assert.equal(g.buyUpgrade('magnet'), true); assert.ok(g.magnet > magnet);
assert.equal(g.buyUpgrade('nonexistent'), false);
const core = g.minSize; assert.equal(g.spendTalent('growth'), true); assert.ok(g.minSize > core);
const beforeDamage = {level: g.data.level, dust: g.data.stardust, xp: g.data.xp, owned: JSON.stringify(g.data.owned)};
for (let i = 0; i < 100; i++) { g.invulnerable = 0; g.damagePlayer(); }
assert.equal(g.size, g.minSize); assert.equal(g.data.level, beforeDamage.level); assert.equal(g.data.stardust, beforeDamage.dust); assert.equal(g.data.xp, beforeDamage.xp); assert.equal(JSON.stringify(g.data.owned), beforeDamage.owned);
assert.equal(g.mode, 'playing');

const move = create(); move.start(); move.asteroids = []; move.enemies = []; move.orbs = [];
const startY = move.player.position.y; advance(move, 2, {vertical: 1}); assert.ok(move.player.position.y > startY + 20);
move.player.yaw = Math.PI / 2; const x = move.player.position.x; advance(move, 2, {forward: 1}); assert.ok(move.player.position.x > x + 20);
move.player.position = {x: WORLD.half - .2, y: 0, z: 160}; move.player.velocity = {x: 40, y: 0, z: 0}; move.update(.04, {forward: 1}); assert.ok(move.player.position.x < -WORLD.half + 10);
move.orbs = []; move.player.position = {x: WORLD.half - 1, y: 0, z: 160}; move.player.velocity = {x: 0, y: 0, z: 0}; move.orb({x: -WORLD.half + .1, y: 0, z: 160}); const beforeOrbs = move.data.stats.orbs; move.update(1 / 60); assert.ok(move.data.stats.orbs > beforeOrbs);
assert.ok(length(delta({x: -WORLD.half - 1, y: -WORLD.height + 1, z: -WORLD.half - 1}, {x: WORLD.half - 1, y: WORLD.height - 1, z: WORLD.half - 1})) < 5);
const time = move.data.stats.time, pos = {...move.player.position}; move.pause(); advance(move, 20, {forward: 1}); assert.equal(move.data.stats.time, time); assert.deepEqual(move.player.position, pos);

const combat = create(); combat.start(); combat.orbs = []; combat.enemies = []; combat.asteroids = [];
combat.player.position = {x: -150, y: 0, z: 150}; combat.player.yaw = 0; combat.player.pitch = 0;
const asteroid = {id: 999, position: {x: -150, y: 0, z: 120}, velocity: {x: 0, y: 0, z: 0}, radius: 3, hp: 4, maxHp: 4, flash: 0}; combat.asteroids.push(asteroid);
assert.equal(combat.useSkill('laser'), true); assert.equal(asteroid.hp, 2); assert.equal(combat.useSkill('laser'), false);
advance(combat, .8); assert.equal(combat.useSkill('laser'), true); assert.equal(combat.data.stats.asteroids, 1); assert.ok(combat.orbs.some(o => o.kind === 'dropped'));
assert.equal(combat.useSkill('shield'), true); const growth = combat.data.growth; assert.equal(combat.damagePlayer(), false); assert.equal(combat.data.growth, growth);
assert.equal(combat.useSkill('dash'), true); assert.equal(combat.useSkill('dash'), false); assert.equal(combat.useSkill('wave'), true); assert.equal(combat.waves.length, 1);
for (const p of [{x: -10, y: 0, z: 10}, {x: 10, y: 0, z: 10}, {x: 10, y: 0, z: -10}, {x: -10, y: 0, z: -10}]) { combat.player.position = p; combat.player.velocity = {x: 0, y: 0, z: 0}; combat.update(1 / 60); }
assert.equal(combat.data.stats.zones.length, 4); assert.equal(combat.claimQuest('universe'), true);
const event = combat.spawnEvent('comet'); assert.equal(combat.drainEvents().some(e => e.type === 'phenomenon' && e.id === event.id), true); advance(combat, 1); assert.ok(combat.orbs.some(o => o.kind === 'comet'));

// Targeted regressions for the mechanics revision.
function empty() {
  const w = create(); w.start(); w.orbs = []; w.asteroids = []; w.enemies = []; w.eventClock = 1e9;
  w.player.position = {x: -100, y: 0, z: 100}; w.player.yaw = 0; w.player.pitch = 0;
  return w;
}
const rock = (id, x, y, z, hp = 4, radius = 3) => ({id, position: {x, y, z}, velocity: {x: 0, y: 0, z: 0}, hp, maxHp: hp, radius, flash: 0, seed: .2});
const dash = empty(); dash.data.upgrades.speed = 6;
dash.orb({x: -97.7, y: 0, z: 96.9}); const fastOrb = dash.orbs[0].id;
dash.useSkill('dash'); assert.ok(length(dash.player.velocity) > 150);
dash.player.yaw = 1; dash.update(.04); assert.equal(dash.orbs.some(o => o.id === fastOrb), false, 'swept pickup catches a glancing orb between frame endpoints');
assert.equal(dash.player.velocity.x, 0, 'dash follows its announced direction'); advance(dash, 1.8); assert.ok(length(dash.player.velocity) < .05, 'releasing movement brakes without a long slide');
const wrapDash = empty(); wrapDash.data.upgrades.speed = 6; wrapDash.player.position.x = WORLD.half - 1; wrapDash.player.yaw = Math.PI / 2;
wrapDash.orb({x: -WORLD.half + 2.1, y: 2.3, z: 100}); const wrappedOrb = wrapDash.orbs[0].id;
wrapDash.useSkill('dash'); wrapDash.update(.04); assert.ok(wrapDash.player.position.x < -WORLD.half + 10); assert.ok(!wrapDash.orbs.some(o => o.id === wrappedOrb), 'swept pickups survive the world seam');
const magnetLatch = empty(); magnetLatch.orb({x: -96, y: 0, z: 96}); const caught = magnetLatch.orbs[0];
magnetLatch.update(1 / 60); assert.ok(caught.pulled > 0); magnetLatch.player.position.z -= 15;
advance(magnetLatch, 1.2); assert.ok(!magnetLatch.orbs.some(o => o.id === caught.id), 'magnet capture persists when the player leaves the initial radius');

const wave = empty(), waveRock = rock(9001, -100, 0, 80, 8, 2); wave.asteroids = [waveRock];
wave.useSkill('wave'); assert.equal(waveRock.hp, 8, 'wave has no instantaneous damage');
advance(wave, .4); assert.equal(waveRock.hp, 8); advance(wave, .35); assert.equal(waveRock.hp, 4, 'damage arrives with the wavefront');
advance(wave, .5); assert.equal(waveRock.hp, 4, 'one wave damages a target once'); assert.equal(wave.waves.length, 0);
const wavePickup = empty(); wavePickup.orb({x: -78, y: 1, z: 100}, {event: true}); const waveOrb = wavePickup.orbs[0];
wavePickup.useSkill('wave'); advance(wavePickup, .4); assert.ok(!waveOrb.pulled); advance(wavePickup, .55); assert.ok(waveOrb.pulled > 0); advance(wavePickup, 1); assert.ok(!wavePickup.orbs.some(o => o.id === waveOrb.id));

const aim = empty(), near = rock(9002, -100, 0, 70), far = rock(9003, -100, 0, 40);
aim.asteroids = [far, near]; assert.equal(aim.aim().target.id, near.id); assert.equal(aim.aim().distance, 27);
aim.useSkill('laser'); const impact = aim.drainEvents().find(e => e.type === 'impact'); assert.equal(impact.targetType, 'asteroid'); assert.equal(impact.position.z, 73, 'impact is on the visible surface');
advance(aim, .8); aim.useSkill('laser'); assert.ok(aim.drainEvents().some(e => e.type === 'destroy' && e.targetType === 'asteroid'), 'target kind cannot overwrite the effect event type');
const assist = empty(); assist.asteroids = [rock(9004, -95.7, 0, 60)]; assert.ok(assist.aim().assisted); assist.useSkill('laser'); assert.equal(assist.asteroids[0].hp, 2);
assist.asteroids[0].position.x = -85; assert.equal(assist.aim().target, undefined, 'assist does not select a distant side target');
const repeat = empty(); repeat.asteroids = [rock(9005, -100, 0, 60, 100)]; advance(repeat, 2, {fire: true}); assert.equal(repeat.asteroids[0].hp, 94, 'held laser respects its cooldown');
repeat.pause(); advance(repeat, 2, {fire: true}); assert.equal(repeat.asteroids[0].hp, 94);

const bump = empty(); bump.data.growth = 1; bump.data.stardust = 123; const obstacle = rock(9006, -100, 0, 98); bump.asteroids = [obstacle];
bump.update(1 / 60); assert.ok(length(delta(bump.player.position, obstacle.position)) > bump.size + obstacle.radius); assert.equal(bump.data.stardust, 123); assert.equal(bump.data.growth, .65);
bump.player.position = {...obstacle.position}; bump.update(1 / 60); assert.ok(length(delta(bump.player.position, obstacle.position)) > bump.size + obstacle.radius, 'invulnerability still separates overlapping objects');
const blockedHit = empty(); blockedHit.asteroids = [rock(9007, -100, 0, 98)]; blockedHit.useSkill('shield'); blockedHit.update(1 / 60);
assert.equal(blockedHit.data.stats.asteroids, 1); assert.ok(blockedHit.drainEvents().some(e => e.type === 'block'));

const warning = empty(), enemy = structuredClone(create().enemies[0]);
warning.player.position = {x: 40, y: 0, z: 100}; enemy.position = {x: 40, y: 0, z: 80}; enemy.home = {...enemy.position}; enemy.state = 'roam'; enemy.timer = 0; warning.enemies = [enemy];
warning.update(1 / 60); assert.equal(enemy.state, 'windup'); assert.ok(warning.drainEvents().some(e => e.type === 'warning'));
const advertised = {...enemy.direction}, windupPosition = {...enemy.position}; advance(warning, ENEMIES.windup - .15); assert.deepEqual(enemy.position, windupPosition);
warning.player.position.x += 18; advance(warning, .25); assert.equal(enemy.state, 'lunge'); assert.deepEqual(enemy.direction, advertised, 'telegraphed lunge does not home onto a dodging player');
advance(warning, 1); assert.equal(enemy.state, 'recovery'); assert.ok(warning.invulnerable <= 0, 'sidestepping avoids the attack');

const legacy = {...g.snapshot(), version: 1, questCurrency: 7, owned: ['ocean', 'avatar', 'saturn'], equipped: {...g.data.equipped, skin: 'avatar', ring: 'saturn'}};
const migrated = validateState(legacy); assert.equal(migrated.version, SAVE_VERSION); assert.equal(migrated.questCurrency, 57); assert.equal(migrated.equipped.skin, 'ocean'); assert.equal(migrated.equipped.ring, 'saturn');
assert.equal(migrated.level, legacy.level); assert.equal(migrated.stardust, legacy.stardust); assert.deepEqual(migrated.claimed, legacy.claimed); assert.equal(validateState(migrated).questCurrency, 57, 'refund is applied exactly once');

// Cosmetic state cannot change AI positions or collision targets.
const aiA = create(), stateB = initialState(); stateB.owned.push('moon'); stateB.equipped.satellite = 'moon'; const aiB = create(stateB);
for (const ai of [aiA, aiB]) { ai.start(); ai.player.position = {x: 30, y: 0, z: 80}; ai.orbs = []; ai.asteroids = []; }
advance(aiA, 2); advance(aiB, 2); assert.deepEqual(aiA.enemies.map(e => e.position), aiB.enemies.map(e => e.position));

const data = new Map(); const memory = {getItem: k => data.get(k) ?? null, setItem: (k, v) => data.set(k, v)};
const saving = new SaveService(memory); assert.equal(saving.load().level, 1); assert.equal(saving.save(g.snapshot()), true);
let restored = new SaveService(memory).load(); assert.equal(restored.level, g.data.level); assert.equal(restored.equipped.skin, 'violet'); assert.deepEqual(restored.claimed, g.data.claimed);
assert.equal(saving.save(g.snapshot()), true); data.set(saving.key, '{broken json'); restored = new SaveService(memory).load(); assert.equal(restored.equipped.skin, 'violet');
data.set(saving.key, JSON.stringify(legacy)); const upgradeSave = new SaveService(memory); const upgradeLoad = upgradeSave.load();
assert.equal(upgradeLoad.questCurrency, 57); assert.match(upgradeSave.message, /50/); assert.ok(upgradeSave.save(upgradeLoad)); assert.equal(new SaveService(memory).load().questCurrency, 57);
data.set(saving.key, '{broken json'); const migratedBackup = new SaveService(memory).load(); assert.equal(migratedBackup.questCurrency, 57); assert.equal(migratedBackup.equipped.skin, 'ocean');
const blocked = new SaveService({getItem() {throw Error('denied');}, setItem() {throw Error('denied');}}); assert.equal(blocked.load().level, 1); assert.equal(blocked.save(g.snapshot()), false);
const sanitized = validateState({xp: NaN, stardust: -1, level: Infinity, equipped: {skin: 'unknown'}, owned: ['unknown'], upgrades: {speed: 999}, position: {x: 100000}}); assert.equal(sanitized.level, 1); assert.equal(sanitized.stardust, 0); assert.equal(sanitized.equipped.skin, 'ocean'); assert.equal(sanitized.upgrades.speed, 10); assert.ok(Math.abs(sanitized.position.x) <= WORLD.half);
assert.throws(() => validateState({version: 99}), /NEWER_SAVE/);

// A seven-minute flight remains an endless simulation with bounded entity counts.
const soak = create(); soak.start(); let phenomena = 0;
for (let i = 0; i < 7 * 60 * 60; i++) {
  soak.update(1 / 60, {forward: .6, strafe: Math.sin(i / 450) * .25, vertical: Math.sin(i / 800) * .12, lookX: .13});
  for (const e of soak.drainEvents()) if (e.type === 'phenomenon') phenomena++;
  if (i % 240 === 0) { assert.ok(soak.orbs.length <= WORLD.maxOrbs); assert.ok(Number.isFinite(soak.size)); assert.ok(soak.size >= soak.minSize); }
}
assert.equal(soak.mode, 'playing'); assert.ok(soak.data.stats.time > 419); assert.ok(phenomena >= 3); assert.ok(soak.data.stats.orbs > 0);
console.log(`PASS: 3D movement, wrap on all axes, orb collection, permanent growth, damage without wipes, swept dash/magnet pickups, wave timing, laser aim/repeat, telegraphed enemies, collision separation, abilities, asteroid drops, four zones, quests/cosmetics, talents/upgrades, cosmetic-independent AI, save migration/refund/restore/fallback, validation and seven-minute simulation (${soak.data.stats.orbs} orbs, ${phenomena} events).`);
