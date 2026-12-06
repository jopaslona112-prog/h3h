import {LANDMARKS, CONTRACTS} from './config.mjs';
import {delta, length, sweptDistance, wrap} from './engine.mjs';

export function contractInfo(world) {
  const active = world.data.contract;
  if (!active) return null;
  const rule = CONTRACTS.find(c => c.id === active.id);
  const target = Math.round(rule.target * (1 + active.tier * .12));
  return {...rule, target, progress: Math.min(target, Math.max(0, world.data.stats[rule.stat] - active.baseline)), tokens: 20 + active.tier * 2, dust: 120 + active.tier * 25};
}
export function startContract(world, id) {
  const rule = CONTRACTS.find(c => c.id === id);
  if (!rule || world.data.contract) return false;
  world.data.contract = {id, baseline: world.data.stats[rule.stat], tier: Math.min(50, world.data.stats.contracts)};
  return true;
}
export function claimContract(world) {
  const c = contractInfo(world);
  if (!c || c.progress < c.target) return false;
  world.data.questCurrency += c.tokens;
  world.data.stardust += Math.round(c.dust * (1 + world.data.talents.explorer * .1));
  world.data.stats.contracts++; world.data.contract = null;
  world.emit('reward', {amount: c.tokens, title: c.name}); return true;
}
export function travelTo(world, id) {
  const l = LANDMARKS.find(l => l.id === id);
  if (!l || !world.data.discoveries.includes(id)) return false;
  world.player.position = {...l.position, z: l.position.z + 30};
  world.player.velocity = {x: 0, y: 0, z: 0}; world.trail = [];
  world.invulnerable = 4; world.emit('travel', {name: l.name});
  return true;
}
export function setupExpedition(world) {
  world.chain = 0; world.chainTimer = 0; world.scan = null; world.resonance = false; world.landmarkSpawned = new Map();

}
export function updateExpedition(world, dt, previous) {
  const d = world.data, p = world.player.position;
  d.stats.distance += length(delta(p, previous));
  world.chainTimer = Math.max(0, world.chainTimer - dt);
  if (!world.chainTimer) world.chain = 0;
  const l = LANDMARKS.find(l => !d.discoveries.includes(l.id) && length(delta(l.position, p)) < 23 + world.size + d.upgrades.scanner * 3);
  if (l) {
    if (world.scan?.id !== l.id) world.scan = {id: l.id, name: l.name, progress: 0};
    world.scan.progress += dt;
    if (world.scan.progress >= 3 - d.upgrades.scanner * .2) {
      d.discoveries.push(l.id); d.questCurrency += 15;
      d.stardust += Math.round(100 * (1 + d.talents.explorer * .1));
      world.emit('discovery', {name: l.name, position: {...l.position}}); world.scan = null;
    }
  } else world.scan = null;
  for (const landmark of LANDMARKS) if (length(delta(landmark.position, p)) < 170 && world.time >= (world.landmarkSpawned.get(landmark.id) || 0)) { world.spawnStructure(landmark.id === 'heart' ? 'heart' : 'spiral', landmark.position, 100); world.landmarkSpawned.set(landmark.id, world.time + 120); }
  world.resonance = false;
  for (const e of world.phenomena) {
    const distance = length(delta(e.position, p));
    if (e.kind === 'relic' && !e.completed) {
      e.scanProgress = distance < 18 + world.size + d.upgrades.scanner * 3 ? (e.scanProgress || 0) + dt : Math.max(0, (e.scanProgress || 0) - dt);
      if (e.scanProgress >= 5 - d.upgrades.scanner * .2) {
        e.completed = true; e.ttl = e.age + 3; d.stats.relics++; d.questCurrency += 18; d.stardust += 140;
        world.spawnStructure('spiral', e.position, 30); world.emit('relicComplete', {position: {...e.position}});
      }
    }
    if (e.kind === 'pulsar' && e.emission <= 0) {
      e.emission = 5; e.pulseAt = e.age;
      if (distance < 70 && world.shieldTime > 0) {
        d.stats.pulses++; d.stardust += 45; d.questCurrency += 3;
        world.emit('pulseCaught', {position: {...p}});
      } else if (distance < 90) world.emit('pulse', {position: {...e.position}});
      for (let i = 0; i < 10; i++) {
        const angle = i * Math.PI / 5;
        world.orb({x:e.position.x + Math.cos(angle)*35, y:e.position.y, z:e.position.z + Math.sin(angle)*35}, {event:true,kind:'pulsar',value:8,ttl:12});
      }
    }
    if (e.kind === 'aurora' && distance < 65) { world.resonance = true; world.flow = Math.max(.8, world.flow); }
    if (e.kind === 'rift' && !e.completed && sweptDistance(e.position, previous, p) < 12 + world.size) {
      e.stage = (e.stage || 0) + 1;
      if (e.stage >= 3) {
        e.completed = true; e.ttl = e.age + 2; d.stats.rifts++; d.questCurrency += 15; d.stardust += 90;
        world.emit('riftComplete', {position: {...p}});
      } else {
        const f = world.forward; e.position = world.nearby(20);
        for (const a of ['x','y','z']) e.position[a] += f[a] * 65;
        world.emit('checkpoint', {stage: e.stage});
      }
    }
    if (['bloom', 'aurora'].includes(e.kind) && e.emission <= 0) {
      const amount = e.kind === 'bloom' ? 12 : 6;
      for (let i = 0; i < amount; i++) {
        const angle = e.age * .5 + i / amount * Math.PI * 2, radius = e.kind === 'bloom' ? 10 + e.age % 22 : 40;
        world.orb({x: e.position.x + Math.cos(angle)*radius, y: e.position.y + Math.sin(angle*2)*10, z: e.position.z + Math.sin(angle)*radius}, {event:true, kind:e.kind, value: e.kind === 'bloom' ? 5 : 7, ttl:25});
      }
      e.emission = 3;
    }
  }
}
