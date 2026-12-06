import assert from 'node:assert/strict';
import {Se,Ce,Te,Ee,Ae,De} from '../public/spider/game/store.mjs';
import {createScene,createPrey,stepScene} from '../public/spider/game/simulation.mjs';
import {WEB,onWeb} from '../public/spider/game/catalog.mjs';
import {atlases} from '../public/spider/game/atlases.mjs';
import {spriteFrame} from '../public/spider/game/sprites.mjs';
import {readFile} from 'node:fs/promises';
const now=Date.UTC(2026,9,10,12);
const legacy={...Se(now-8*86400000,'UTC'),name:'Старый друг',xp:180,hunger:40,inventory:{fly:5,cricket:6,worm:7,beetle:8},prey:{kind:'cricket',x:880,y:540,created:now-1000}};
const before=structuredClone(legacy),migrated=Ce(legacy,now);
assert.deepEqual(legacy,before,'migration does not mutate input');
assert.equal(migrated.species,'jumper');assert.equal(migrated.schemaVersion,2);assert.equal(migrated.name,legacy.name);assert.equal(migrated.xp,180);assert.deepEqual(migrated.inventory,legacy.inventory);assert.deepEqual(migrated.prey,legacy.prey);assert.equal(Te(migrated,now).stage,3);
assert.throws(()=>Ee(migrated,{action:'species',value:'weaver'},now),/охоты/);
assert.throws(()=>Ee(migrated,{action:'biome',value:'moon'},now),/охоты/);
assert.equal(Ee(migrated,{action:'lighting',value:'night'},now).pet.lighting,'night');
let clean=Ce(Se(now-86400000,'UTC'),now);clean.hunger=30;
for(const species of ['jumper','weaver','funnel']){
 let pet=Ee(clean,{action:'species',value:species},now).pet;
 assert.equal(pet.xp,clean.xp);assert.deepEqual(pet.inventory,clean.inventory);
 pet=Ee(pet,{action:'feed',food:'fly',x:species==='weaver'?WEB.x+70:820,y:species==='weaver'?WEB.y+60:540,requestId:'release'},now+10000).pet;
 assert.equal(pet.inventory.fly,clean.inventory.fly-1);
 assert.equal(Ee(pet,{action:'feed',food:'fly',requestId:'release'},now+10000).pet.inventory.fly,pet.inventory.fly,'retry does not spend twice');
 const scene=createScene();scene.food=createPrey(pet.prey.kind,pet.prey.x,pet.prey.y);const phases=new Set();let caught=0;
 for(let t=0;t<50000;t+=40){const events=stepScene(scene,Te(pet,now),40,t,()=>.5);if(scene.food)phases.add(scene.food.phase);caught+=events.filter(e=>e==='caught').length;}
 assert.equal(caught,1,species+' emits one completed meal');assert.equal(scene.food,null);
 for(const required of species==='jumper'?['crouch','pounce','eat']:species==='weaver'?['trapped','approach','wrap','eat']:['alert','dash','drag','eat'])assert.ok(phases.has(required),species+' '+required);
 if(species==='jumper')assert.equal(scene.web,0,'hunter does not build a catching web');
 const eaten=Ee(pet,{action:'eat',requestId:'meal'},now+60000).pet;
 assert.equal(eaten.observations[species],1);assert.equal(eaten.xp,pet.xp+4);assert.equal(eaten.prey,undefined);
 assert.equal(Ee(eaten,{action:'eat',requestId:'meal'},now+60000).pet.observations[species],1);
 assert.throws(()=>Ee(eaten,{action:'eat',requestId:'other'},now+60000),/нет жучка/);
}
// Ground prey eventually reaches the web; reloading an active hunt consumes no extra inventory.
let webPet=Ee(clean,{action:'species',value:'weaver'},now).pet;
webPet=Ee(webPet,{action:'feed',food:'worm',x:155,y:572},now+10000).pet;
const restored=Ce(JSON.parse(JSON.stringify(webPet)),now+15000);assert.equal(restored.inventory.worm,clean.inventory.worm-1);
const ground=createScene();ground.food=createPrey('worm',155,572);let meals=0;
for(let time=0;time<60000;time+=40)meals+=stepScene(ground,Te(restored,now),40,time,()=>.5).filter(e=>e==='caught').length;
assert.equal(meals,1);assert.ok(onWeb(WEB.x,WEB.y));
const sleeping=createScene();stepScene(sleeping,{...Te(clean,now),species:'weaver',sleeping:true},16,0);assert.equal(sleeping.mode,'going-home');
assert.throws(()=>Ee(clean,{action:'species',value:'unknown'},now),/нет/);
assert.throws(()=>Ee(clean,{action:'biome',value:'unknown'},now),/нет/);
const gift=Ee(clean,{action:'daily'},now).pet;assert.equal(Object.values(gift.inventory).reduce((a,b)=>a+b,0),Object.values(clean.inventory).reduce((a,b)=>a+b,0)+5);assert.throws(()=>Ee(gift,{action:'daily'},now),/завтра/);
const data=new Map([[De,JSON.stringify(legacy)]]);globalThis.localStorage={getItem:k=>data.get(k)||null,setItem:(k,v)=>data.set(k,v)};
await Ae();assert.equal(data.get(De+'.backup-before-v17'),JSON.stringify(legacy));assert.equal(JSON.parse(data.get(De)).schemaVersion,2);
data.set(De,'broken');await assert.rejects(Ae,/прочитать/);assert.equal(data.get(De),'broken','invalid data is never overwritten');
for(const [kind,atlas] of Object.entries(atlases)){
 const png=await readFile(new URL('../public/spider/assets/'+kind+'-v17.png',import.meta.url));
 assert.equal(png.readUInt32BE(16),atlas.width);assert.equal(png.readUInt32BE(20),atlas.height);assert.equal(png[25],6,'RGBA asset');assert.equal(atlas.frames.length,36);
 for(const {rect:[x,y,w,h],anchor:[ax,ay]} of atlas.frames){assert.ok(x>=0&&y>=0&&x+w<=atlas.width&&y+h<=atlas.height,'frame stays within image');assert.ok(ax>0&&ax<w&&ay>0&&ay<h-3,'complete feet with transparent gutter');}
 assert.ok(atlas.frames.slice(18,24).includes(spriteFrame(kind,'attack','wrap',700)),'wrapping uses silk-working row');
 assert.ok(atlas.frames.slice(24,30).includes(spriteFrame(kind,'sleep',null,700)),'sleep has its own row');
 assert.equal(spriteFrame(kind,'idle',null,300,true),spriteFrame(kind,'idle',null,1200,true),'reduced-motion idle stays still');
}
console.log('PASS: legacy migration/backup; three hunting state machines; web capture/wrapping, ambush/drag, one reward per prey, inventory/retry, active-hunt reload, sleep restore, selection/daily gifts; 72 RGBA sprite frames, uncropped anchors and correct animation rows.');
