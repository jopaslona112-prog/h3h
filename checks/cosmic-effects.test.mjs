import assert from 'node:assert/strict';
import * as THREE from '../public/cosmic/vendor/three.module.js';
import {CosmicRenderer} from '../public/cosmic/renderer.mjs';
import {CosmicWorld} from '../public/cosmic/engine.mjs';
import {initialState} from '../public/cosmic/state.mjs';
import {CosmicAudio} from '../public/cosmic/audio.mjs';
import {ZONES, COSMETICS} from '../public/cosmic/config.mjs';

// Exercise real geometry, transforms and effect lifecycle without claiming GPU/browser QA.
const world = new CosmicWorld(initialState(), () => .47);
const view = Object.assign(Object.create(CosmicRenderer.prototype), {
  world, scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(62, 16 / 9, .1, 1300),
  renderer: {render(scene) { scene.updateMatrixWorld(true); }}, clock: 0, width: 1280, height: 720,
  calm: false, quality: 'auto', effects: [], lastSkin: '', collectPulse: 0, hurtPulse: 0, shieldPulse: 0,
  tmp: new THREE.Object3D(), vec: new THREE.Vector3(), zoneColor: new THREE.Color(ZONES[0].color),
  fogColor: new THREE.Color(ZONES[0].fog), nebulaColor: new THREE.Color(ZONES[0].nebula)
});
view.scene.fog = new THREE.FogExp2(ZONES[0].fog, .0028);
view.createSky(); view.createPlayer(); view.createWorldMeshes(); view.draw(1 / 60, 0);
assert.ok(view.globe.visible); assert.equal(view.avatar, undefined);
for (const c of COSMETICS) world.data.equipped[c.slot] = c.id;
world.start(); world.useSkill('shield'); world.useSkill('dash'); world.useSkill('wave');
world.useSkill('laser'); world.spawnEvent('comet');
world.enemies[0].state = 'windup'; world.enemies[0].timer = .5;
const pos = {...world.player.position};
for (const type of ['collect', 'impact', 'destroy', 'block', 'hit']) view.onEvent({type, position: pos, radius: 3});
for (const e of world.drainEvents()) view.onEvent(e);
world.update(.04, {boost: true, forward: 1}); view.draw(.04, .04);
assert.ok(view.shield.visible && view.shieldHull.visible && view.beam.visible);
assert.ok(view.waveMeshes[0].visible); assert.equal(view.waveMeshes[0].scale.x, world.waves[0].reach);
assert.ok(view.streaks.visible); assert.ok(view.ripples.some(r => r.active)); assert.ok(view.effects.length > 0);
assert.ok(view.moon.visible && view.rings.visible);
for(const kind of ['relic','pulsar']){world.phenomena=[];world.spawnEvent(kind);view.draw(.02,1);assert.equal(view.eventMeshes.size,1);}
for(const c of COSMETICS.filter(c=>c.slot==='skin')){world.data.equipped.skin=c.id;view.draw(.02,1);assert.equal(view.planetMat.uniforms.uPattern.value,c.pattern||0);}
let objects = 0;
view.scene.traverse(object => {
  objects++;
  for (const value of [...object.position.toArray(), ...object.scale.toArray(), ...object.quaternion.toArray(), ...object.matrixWorld.elements]) assert.ok(Number.isFinite(value), `finite transform for ${object.type}`);
  if (object.geometry) for (const attribute of Object.values(object.geometry.attributes)) for (const value of attribute.array) assert.ok(Number.isFinite(value), 'finite mesh attributes');
});
for (let i = 0; i < 200; i++) view.onEvent({type: 'destroy', position: pos, radius: 3});
assert.ok(view.effects.length <= 550); assert.equal(view.ripples.length, 16);
for (let i = 1; i <= 100; i++) view.draw(.04, .04 + i * .04);
assert.equal(view.effects.length, 0); assert.ok(view.ripples.every(r => !r.active)); assert.equal(view.beam.visible, false);
view.calm = true; view.draw(.04, 5); assert.equal(view.streaks.visible, false);
view.onEvent({type: 'collect', position: pos}); assert.equal(view.effects.length, 0);

// Music cannot consume the action channel; sound bursts are bounded and independently rate-limited.
const param = () => ({setValueAtTime() {}, exponentialRampToValueAtTime() {}});
const audio = new CosmicAudio();
audio.ctx = {currentTime: 10, state: 'running', createOscillator: () => ({frequency: param(), connect() {}, disconnect() {}, start() {}, stop() {}}), createGain: () => ({gain: param(), connect() {}, disconnect() {}})};
audio.music = {}; audio.fx = {}; audio.delay = {};
for (let i = 0; i < 20; i++) audio.tone(440, 1);
assert.equal(audio.voices.length, 16);
audio.effect('dash'); audio.effect('laser'); audio.effect('block'); assert.equal(audio.voices.length, 20);
for (let i = 0; i < 100; i++) audio.effect('impact'); assert.equal(audio.voices.length, 21);
audio.ctx.currentTime += 2; audio.effect('wave'); assert.equal(audio.voices.length, 1);
audio.enabled = false; audio.effect('laser'); assert.equal(audio.voices.length, 1);
console.log(`PASS: ${objects} Three.js objects, beam/wave/shield/streak transforms, bounded particles/ripples, effect expiry, calm mode, reserved audio voices and sound limits. GPU rendering not exercised.`);
