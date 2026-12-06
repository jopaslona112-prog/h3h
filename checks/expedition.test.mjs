import assert from 'node:assert/strict';
import {CosmicWorld} from '../public/cosmic/engine.mjs';
import {initialState, validateState} from '../public/cosmic/state.mjs';
import {WORLD, LANDMARKS, QUESTS, COSMETICS, EVENT_NAMES} from '../public/cosmic/config.mjs';
import {startContract, claimContract, contractInfo, travelTo} from '../public/cosmic/expedition.mjs';
const w=new CosmicWorld(initialState(),()=>.41);w.start();w.asteroids=[];w.enemies=[];w.orbs=[];w.eventClock=1e9;
assert.equal(WORLD.half,1080);assert.equal(QUESTS.length,40);assert.equal(COSMETICS.filter(c=>c.slot==='skin').length,21);assert.equal(Object.keys(EVENT_NAMES).length,10);
for(let i=0;i<100;i++) w.collect({value:3,event:false,phase:0,position:w.player.position});
assert.equal(w.multiplier,2.5);assert.equal(w.data.stats.bestChain,100);
const old=w.snapshot();const migrated=validateState({...old,version:2,cameraZoom:9});assert.equal(migrated.cameraZoom,3.2);assert.equal(migrated.level,old.level);assert.deepEqual(migrated.claimed,old.claimed);
assert.equal(travelTo(w,'home'),false);
w.player.position={...LANDMARKS[0].position};w.player.velocity={x:0,y:0,z:0};
for(let i=0;i<200;i++)w.update(.02);
assert.ok(w.data.discoveries.includes('home'));assert.equal(w.data.discoveries.length,1);
const tokens=w.data.questCurrency;for(let i=0;i<200;i++)w.update(.02);assert.equal(w.data.questCurrency,tokens,'landmark reward is not repeated');
assert.equal(travelTo(w,'home'),true);assert.equal(travelTo(w,'forge'),false);
assert.ok(startContract(w,'gather'));assert.equal(startContract(w,'salvage'),false);assert.equal(claimContract(w),false);
const contract=contractInfo(w);w.data.stats.orbs+=contract.target;assert.ok(claimContract(w));assert.equal(claimContract(w),false);assert.equal(w.data.stats.contracts,1);assert.ok(startContract(w,'salvage'));
const saved=validateState(w.snapshot());assert.equal(saved.contract.id,'salvage');assert.deepEqual(saved.discoveries,['home']);
w.phenomena=[];const rift=w.spawnEvent('rift');
for(let stage=0;stage<3;stage++){w.player.position={...rift.position};w.player.velocity={x:0,y:0,z:0};w.update(.02);}
assert.ok(rift.completed);assert.equal(w.data.stats.rifts,1);for(let i=0;i<5;i++)w.update(.02);assert.equal(w.data.stats.rifts,1);
w.phenomena=[];const aurora=w.spawnEvent('aurora');w.player.position={...aurora.position};w.update(.02);assert.ok(w.resonance);assert.ok(w.orbs.some(o=>o.kind==='aurora'));
w.data.stardust=100000;const cooldown=w.cooldownFor('laser');assert.ok(w.buyUpgrade('reactor'));assert.ok(w.cooldownFor('laser')<cooldown);
w.data.talentPoints=1;assert.ok(w.spendTalent('resonance'));assert.equal(w.data.talents.resonance,1);
w.data.questCurrency=10000;for(const c of COSMETICS){assert.ok(w.buyCosmetic(c.id));}assert.equal(w.data.owned.length,COSMETICS.length);
w.phenomena=[];for(const kind of Object.keys(EVENT_NAMES)){w.phenomena=[];w.spawnEvent(kind);for(let i=0;i<200;i++)w.update(.02);assert.ok(w.orbs.length<=WORLD.maxOrbs);}
console.log('PASS: 40 quests, 21 planet skins, ten events, scanning/reward uniqueness, rift checkpoints, repeatable contracts, resonance, upgrades, talents and save migration.');
