import {WORLD, FLIGHT, ENEMIES, SKILLS, ZONES, UPGRADES, COSMETICS, QUESTS, TALENTS, EVENT_NAMES, xpForLevel, upgradeCost} from './config.mjs';
import {validateState} from './state.mjs';
import {setupExpedition, updateExpedition} from './expedition.mjs';
export const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
export const wrap = (v, half) => ((v + half) % (half * 2) + half * 2) % (half * 2) - half;
export const delta = (a, b) => ({x: wrap(a.x - b.x, WORLD.half), y: wrap(a.y - b.y, WORLD.height), z: wrap(a.z - b.z, WORLD.half)});
export const length = v => Math.hypot(v.x, v.y, v.z);
export const normalize = v => { const n = length(v) || 1; return {x: v.x / n, y: v.y / n, z: v.z / n}; };
export const zoneAt = p => p.z >= 0 ? (p.x < 0 ? 0 : 1) : (p.x >= 0 ? 2 : 3);
const add = (a, b, f = 1) => ({x: a.x + b.x * f, y: a.y + b.y * f, z: a.z + b.z * f});
const wrapped = p => ({x: wrap(p.x, WORLD.half), y: wrap(p.y, WORLD.height), z: wrap(p.z, WORLD.half)});
const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;
// The short wrapped segment, rather than only its endpoint, catches pickups during a fast dash.
export function sweptDistance(point, from, to) {
  const path = delta(to, from), offset = delta(point, from);
  const t = clamp(dot(offset, path) / (dot(path, path) || 1), 0, 1);
  return length(add(offset, path, -t));
}

export class CosmicWorld {
  constructor(state, random = Math.random) {
    this.data = validateState(state); this.random = random; this.mode = 'idle'; this.time = 0;
    this.player = {position: {...this.data.position}, velocity: {x: 0, y: 0, z: 0}, yaw: this.data.yaw, pitch: this.data.pitch};
    this.zone = zoneAt(this.player.position); this.orbs = []; this.asteroids = []; this.enemies = []; this.events = []; this.phenomena = [];
    this.cooldowns = {dash: 0, laser: 0, shield: 0, wave: 0}; this.shieldTime = 0; this.dashTime = 0; this.dashDirection = null; this.invulnerable = 0; this.boosting = false;
    this.nextId = 1; this.recycleIndex = 0; this.eventClock = this.data.stats.time < 60 ? Math.max(12, 60 - this.data.stats.time) : 25; this.eventNumber = 0; this.trail = []; this.flow = 0; this.waves = [];
    this.populate(); setupExpedition(this);
    if (!this.data.stats.zones.includes(this.zone)) this.data.stats.zones.push(this.zone);
  }
  get minSize() { return 1.7 + (this.data.level - 1) * (.065 + this.data.talents.growth * .012); }
  get size() { return this.minSize + this.data.growth; }
  get magnet() { return this.size + 4.5 + this.data.upgrades.magnet * 2 + (this.resonance ? 12 : 0); }
  get speed() { return WORLD.baseSpeed * (1 + this.data.upgrades.speed * .12); }
  cooldownFor(id) { return SKILLS[id].cooldown * (1 - this.data.upgrades.reactor * .05) * (id === 'dash' ? 1 - this.data.upgrades.dashDrive * .04 : 1); }
  get dashDuration() { return SKILLS.dash.duration + this.data.upgrades.dashDrive * .035; }
  movementAxis(input = {}) {
    const f = this.forward, r = this.right;
    const v = {x: f.x * (input.forward || 0) + r.x * (input.strafe || 0), y: f.y * (input.forward || 0) + (input.vertical || 0), z: f.z * (input.forward || 0) + r.z * (input.strafe || 0)};
    return length(v) > 1 ? normalize(v) : v;
  }
  get multiplier() { return 1 + Math.min(1.5, Math.floor(this.chain / 10) * .15); }
  get forward() { const p = this.player; return {x: Math.sin(p.yaw) * Math.cos(p.pitch), y: Math.sin(p.pitch), z: -Math.cos(p.yaw) * Math.cos(p.pitch)}; }
  get right() { return {x: Math.cos(this.player.yaw), y: 0, z: Math.sin(this.player.yaw)}; }
  emit(type, data = {}) { this.events.push({...data, type}); }
  drainEvents() { return this.events.splice(0); }
  start() { this.mode = 'playing'; }
  pause() { if (this.mode === 'playing') this.mode = 'paused'; this.boosting = false; }
  snapshot() { this.data.position = {...this.player.position}; this.data.yaw = this.player.yaw; this.data.pitch = this.player.pitch; return structuredClone(this.data); }
  nearby(distance = 90, ahead = false) {
    const r = this.random;
    if (ahead) {
      const f = this.forward, right = this.right;
      let p = add(this.player.position, f, 16 + r() * distance);
      p = add(p, right, (r() - .5) * distance * .65); p.y += (r() - .5) * distance * .5;
      return wrapped(p);
    }
    return wrapped({x: this.player.position.x + (r() - .5) * distance * 2, y: this.player.position.y + (r() - .5) * distance, z: this.player.position.z + (r() - .5) * distance * 2});
  }
  orb(position, options = {}) {
    if (this.orbs.length >= WORLD.maxOrbs) return;
    this.orbs.push({id: this.nextId++, position: wrapped(position), value: options.value || 3, event: !!options.event, kind: options.kind || 'drift', age: 0, ttl: options.ttl ?? 1e9, phase: this.random() * 6.28, origin: options.origin || null});
  }
  populate() {
    for (let i = 0; i < WORLD.orbCount; i++) this.orb(this.nearby(i < 170 ? 85 : 210, i < 60));
    // A three-dimensional, gently curved current is visible from the first frame.
    const f = this.forward, right = this.right;
    for (let i = 0; i < 70; i++) { let p = add(this.player.position, f, 8 + i * 2.2); p = add(p, right, Math.sin(i * .19) * 9); p.y += Math.sin(i * .12) * 7; this.orb(p, {kind: 'current', value: 4}); }
    for (let i = 0; i < WORLD.asteroidCount; i++) {
      const position = i < 12 ? this.nearby(160, true) : {x: (this.random() - .5) * 650, y: (this.random() - .5) * 170, z: (this.random() - .5) * 650};
      const radius = 2.5 + this.random() * 3.4;
      this.asteroids.push({id: this.nextId++, position, velocity: {x: (this.random() - .5) * 2, y: (this.random() - .5), z: (this.random() - .5) * 2}, radius, hp: 4, maxHp: 4, seed: this.random(), flash: 0});
    }
    for (let i = 0; i < WORLD.enemyCount; i++) this.enemies.push({id: this.nextId++, position: {x: 45 + i * 44, y: (i - 2) * 12, z: 80 + i * 25}, home: {x: 45 + i * 44, y: (i - 2) * 12, z: 80 + i * 25}, radius: 2.3, hp: 6, maxHp: 6, phase: this.random() * 6.28, respawn: 0, charging: false, state: 'roam', timer: i * .45, direction: {x: 0, y: 0, z: 1}, flash: 0});
    this.spawnStructure('heart', {x: -165, y: 10, z: -150}, 1e9);
    this.spawnStructure('dna', {x: 130, y: 0, z: -140}, 1e9);
  }
  spawnStructure(type, center, ttl = 80) {
    const count = type === 'heart' ? 64 : 76;
    for (let i = 0; i < count; i++) {
      const t = i / count * Math.PI * 2; let x, y, z;
      if (type === 'heart') { x = 16 * Math.sin(t) ** 3; y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t); z = Math.sin(t * 2) * 2; }
      else if (type === 'dna') { const strand = i % 2, q = Math.floor(i / 2) / (count / 2); x = Math.cos(q * Math.PI * 5 + strand * Math.PI) * 10; z = Math.sin(q * Math.PI * 5 + strand * Math.PI) * 10; y = (q - .5) * 60; }
      else { const q = i / count; x = Math.cos(t * 3) * (5 + q * 22); z = Math.sin(t * 3) * (5 + q * 22); y = (q - .5) * 35; }
      this.orb(add(center, {x, y, z}), {event: true, kind: type, value: 6, ttl});
    }
  }
  spawnEvent(type) {
    const kind = type || ['comet','relic','orbit','pulsar','dna','aurora','meteor','bloom','rift','shadow'][this.eventNumber++ % 10];
    const position = add(this.player.position, this.forward, 75); position.y += 8;
    const event = {id: this.nextId++, kind, position: wrapped(position), age: 0, ttl: kind === 'comet' ? 42 : kind === 'rift' ? 85 : 65, emission: 0, velocity: add({x: 0, y: 0, z: 0}, this.right, 7)};
    if (this.phenomena.length >= 4) return this.phenomena[0];
    this.phenomena.push(event);
    if (kind === 'meteor') {
      for (const [i, a] of this.asteroids.slice(0, 7).entries()) { a.position = wrapped(add(position, {x: (i-3)*10, y: Math.sin(i)*12, z: Math.cos(i)*17})); a.hp = a.maxHp; }
      for (let i=0;i<35;i++) this.orb(add(position, {x:(this.random()-.5)*80,y:(this.random()-.5)*25,z:(this.random()-.5)*50}), {event:true,kind:'meteor',value:9,ttl:65});
    }
    if (kind === 'orbit') this.spawnStructure('spiral', position, 80);
    if (kind === 'dna') this.spawnStructure('dna', position, 80);
    this.emit('phenomenon', {id: event.id, kind, position: event.position});
    return event;
  }
  collect(orb) {
    this.chain++; this.chainTimer = 7 + this.data.talents.resonance * .5; this.data.stats.bestChain = Math.max(this.data.stats.bestChain, this.chain);
    const dust = Math.max(1, Math.round(orb.value * (1 + this.data.upgrades.efficiency * .25) * this.multiplier));
    this.data.stardust += dust; this.data.xp += Math.round((orb.event ? 5 : 3) * (1 + this.data.talents.flow * .08) * (this.resonance ? 1.5 : 1));
    this.data.stats.orbs++; if (orb.event) this.data.stats.eventOrbs++;
    this.data.growth = Math.min(WORLD.maxGrowth, this.data.growth + .014);
    this.flow = Math.min(1, this.flow + .075);
    while (this.data.xp >= xpForLevel(this.data.level) && this.data.level < 200) {
      this.data.xp -= xpForLevel(this.data.level); this.data.level++; this.data.talentPoints++;
      this.emit('level', {level: this.data.level});
    }
    if (this.chain % 25 === 0) this.emit('chain', {count: this.chain});
    this.emit('collect', {position: {...orb.position}, value: dust, event: orb.event, phase: orb.phase});
  }
  damagePlayer(normal) {
    if (this.shieldTime > 0 || this.invulnerable > 0) return false;
    this.chain = 0; this.chainTimer = 0;
    const lost = Math.min(this.data.growth, .35);
    this.data.growth = Math.max(0, this.data.growth - lost); this.invulnerable = 2.5;
    if (normal) { const approach = dot(this.player.velocity, normal); if (approach < 0) this.player.velocity = add(this.player.velocity, normal, -approach * 1.3); }
    else for (const a of ['x', 'y', 'z']) this.player.velocity[a] *= -.35;
    for (let i = 0; i < Math.min(5, Math.ceil(lost * 10)); i++) this.orb(this.nearby(8), {kind: 'dropped', value: 2, ttl: 60});
    this.emit('hit', {lost, position: {...this.player.position}});
    return true;
  }
  damageTarget(target, damage, type, impactPosition = target.position) {
    target.hp -= damage; target.flash = .3;
    this.emit('impact', {position: {...impactPosition}, targetType: type, radius: target.radius});
    if (target.hp > 0) return false;
    const count = type === 'enemy' ? 16 : 10;
    for (let i = 0; i < count; i++) this.orb(add(target.position, {x: (this.random() - .5) * 8, y: (this.random() - .5) * 8, z: (this.random() - .5) * 8}), {kind: 'dropped', value: 5, ttl: 100});
    this.data.stats[type === 'enemy' ? 'enemies' : 'asteroids']++;
    this.emit('destroy', {position: {...target.position}, radius: target.radius, targetType: type});
    if (type === 'enemy') { target.respawn = 45; target.hp = target.maxHp; target.state = 'roam'; target.charging = false; }
    else { target.position = this.nearby(220); target.hp = target.maxHp; }
    return true;
  }
  aim() {
    const skill = SKILLS.laser, origin = this.player.position;
    const intersect = (direction, margin) => {
      let best = null, distance = skill.range;
      for (const [list, type] of [[this.asteroids, 'asteroid'], [this.enemies, 'enemy']]) for (const target of list) {
        if (target.respawn > 0) continue;
        const d = delta(target.position, origin), along = dot(d, direction), radius = target.radius + margin;
        const sideSquared = dot(d, d) - along * along;
        if (sideSquared > radius * radius || along + radius < 0) continue;
        const entry = Math.max(0, along - Math.sqrt(Math.max(0, radius * radius - sideSquared)));
        if (entry < distance) { distance = entry; best = {target, type, distance}; }
      }
      return best;
    };
    const forward = this.forward, direct = intersect(forward, 0), candidate = direct || intersect(forward, skill.assist);
    const direction = candidate && !direct ? normalize(delta(candidate.target.position, origin)) : forward;
    const hit = candidate ? intersect(direction, 0) : null;
    return {...hit, direction, to: wrapped(add(origin, direction, hit?.distance ?? skill.range)), assisted: !!hit && !direct};
  }
  collide(target, type, from) {
    if (target.respawn > 0) return;
    const p = this.player, offset = delta(p.position, target.position), distance = length(offset), radius = this.size + target.radius;
    if (distance >= radius && sweptDistance(target.position, from, p.position) >= radius) return;
    let normal = normalize(distance < radius && distance > .001 ? offset : delta(from, target.position));
    if (length(normal) < .001) normal = {x: 0, y: 1, z: 0};
    let destroyed = false;
    if (this.shieldTime > 0 || this.dashTime > 0) {
      destroyed = this.damageTarget(target, type === 'enemy' ? 7 : 5, type);
      this.emit('block', {position: {...p.position}, radius: this.size * 1.45, shield: this.shieldTime > 0});
    } else if (this.invulnerable <= 0) {
      if (type === 'asteroid' && length(p.velocity) > this.speed * .65) destroyed = this.damageTarget(target, 2, type);
      this.damagePlayer(normal);
    }
    if (!destroyed) {
      p.position = wrapped(add(target.position, normal, this.size + target.radius + .18));
      const approach = dot(p.velocity, normal); if (approach < 0) p.velocity = add(p.velocity, normal, -approach);
    }
  }
  useSkill(id, input = {}) {
    const skill = SKILLS[id];
    if (this.mode !== 'playing' || !skill || this.cooldowns[id] > 0 || id === 'boost') return false;
    this.cooldowns[id] = this.cooldownFor(id);
    if (id === 'dash') { this.dashTime = this.dashDuration; const axis = this.movementAxis(input); this.dashDirection = length(axis) > .05 ? normalize(axis) : length(this.player.velocity) > 1 ? normalize(this.player.velocity) : {...this.forward}; this.data.stats.dashes++; this.player.velocity = add({x: 0, y: 0, z: 0}, this.dashDirection, this.speed * skill.speed); this.invulnerable = Math.max(this.invulnerable, this.dashDuration + .1); }
    if (id === 'shield') { this.shieldTime = skill.duration + this.data.upgrades.shield * .6; this.data.stats.shields++; }
    if (id === 'wave') {
      this.data.stats.waves++;
      this.waves.push({id: this.nextId++, position: {...this.player.position}, age: 0, reach: 0, radius: skill.range + this.data.upgrades.pulse * 3, hit: new Set(), orbs: new Set()});
    }
    if (id === 'laser') {
      const aim = this.aim();
      if (aim.target) this.damageTarget(aim.target, skill.damage + this.data.upgrades.laser * .5, aim.type, aim.to);
      this.emit('laser', {from: {...this.player.position}, to: aim.to, direction: aim.direction, hit: !!aim.target});
    }
    this.emit('skill', {id}); return true;
  }
  questProgress(q) { return Math.min(q.target, q.stat === 'level' ? this.data.level : q.stat === 'landmarks' ? this.data.discoveries.length : q.stat === 'zones' ? this.data.stats.zones.length : this.data.stats[q.stat] || 0); }
  claimQuest(id) {
    const q = QUESTS.find(q => q.id === id);
    if (!q || this.data.claimed.includes(id) || this.questProgress(q) < q.target) return false;
    this.data.claimed.push(id); if (this.data.pinnedQuest === id) this.data.pinnedQuest = null; this.data.questCurrency += q.reward;
    this.emit('reward', {amount: q.reward, title: q.title}); return true;
  }
  buyUpgrade(id) {
    const u = UPGRADES.find(u => u.id === id); if (!u || this.data.level < (u.level || 1)) return false;
    const rank = this.data.upgrades[id], cost = upgradeCost(id, rank);
    if (rank >= u.max || this.data.stardust < cost) return false;
    this.data.stardust -= cost; this.data.upgrades[id]++; this.emit('upgrade', {id}); return true;
  }
  buyCosmetic(id) {
    const c = COSMETICS.find(c => c.id === id); if (!c) return false;
    if (!this.data.owned.includes(id)) { if (this.data.questCurrency < c.cost) return false; this.data.questCurrency -= c.cost; this.data.owned.push(id); }
    this.data.equipped[c.slot] = this.data.equipped[c.slot] === id && c.slot !== 'skin' ? null : id;
    this.emit('cosmetic', {id}); return true;
  }
  spendTalent(id) {
    if (!TALENTS.some(t => t.id === id) || this.data.talentPoints < 1 || this.data.talents[id] >= TALENTS.find(t => t.id === id).max) return false;
    this.data.talentPoints--; this.data.talents[id]++; this.emit('talent', {id}); return true;
  }
  update(deltaTime, input = {}) {
    if (this.mode !== 'playing') return;
    const dt = clamp(deltaTime, 0, .04); this.time += dt; this.data.stats.time += dt;
    for (const id of Object.keys(this.cooldowns)) this.cooldowns[id] = Math.max(0, this.cooldowns[id] - dt);
    this.shieldTime = Math.max(0, this.shieldTime - dt); this.dashTime = Math.max(0, this.dashTime - dt); this.invulnerable = Math.max(0, this.invulnerable - dt); this.flow = Math.max(0, this.flow - dt * .075);
    const p = this.player, previous = {...this.player.position};
    p.yaw += (Number(input.lookX) || 0) * dt * 1.6;
    p.pitch = clamp(p.pitch + (Number(input.lookY) || 0) * dt * 1.3, -1.3, 1.3);
    const f = this.forward, right = this.right;
    const axis = this.movementAxis(input);
    this.boosting = !!input.boost && length(axis) > .05 && this.dashTime <= 0;
    if (this.dashTime > 0) p.velocity = add({x: 0, y: 0, z: 0}, this.dashDirection || f, this.speed * SKILLS.dash.speed);
    else {
      const speed = this.speed * (this.boosting ? SKILLS.boost.speed * (1 + this.data.upgrades.cruise * .07) : 1);
      const rate = length(p.velocity) > speed * 1.15 ? FLIGHT.dashRecovery : length(axis) > .05 ? FLIGHT.acceleration : FLIGHT.braking;
      const ease = 1 - Math.exp(-dt * rate);
      for (const a of ['x', 'y', 'z']) p.velocity[a] += (axis[a] * speed - p.velocity[a]) * ease;
    }
    p.position = wrapped(add(p.position, p.velocity, dt));
    if (this.boosting) this.data.stats.boostDistance += length(delta(p.position, previous));
    updateExpedition(this, dt, previous);
    if (input.fire) this.useSkill('laser');
    const zone = zoneAt(p.position);
    if (zone !== this.zone) { this.zone = zone; if (!this.data.stats.zones.includes(zone)) this.data.stats.zones.push(zone); this.emit('zone', {zone}); }
    this.trail.push({...p.position}); if (this.trail.length > 55) this.trail.shift();
    for (let i = this.orbs.length - 1; i >= 0; i--) {
      const o = this.orbs[i]; o.age += dt;
      if (o.age > o.ttl) { this.orbs.splice(i, 1); continue; }
      const d = delta(p.position, o.position), distance = length(d);
      const passed = sweptDistance(o.position, previous, p.position);
      if (passed < this.size + .9) { this.collect(o); this.orbs.splice(i, 1); continue; }
      o.pulled = Math.max(0, (o.pulled || 0) - dt);
      if (distance < this.magnet || passed < this.magnet) o.pulled = Math.max(o.pulled, FLIGHT.captureTime);
      o.attraction = o.pulled > 0 ? clamp(1 - distance / (this.magnet * 2.5), .18, 1) : 0;
      if (o.pulled > 0) {
        const ease = 1 - Math.exp(-dt * (FLIGHT.magnetPull + 7 * Math.max(0, 1 - distance / this.magnet)));
        let next = add(o.position, d, ease);
        if (distance > this.size * 1.4) next = add(next, {x: -d.z, y: Math.sin(o.phase + o.age * 3) * distance * .08, z: d.x}, dt * .6);
        o.position = wrapped(next);
      }
      else if (o.kind === 'drift') o.position.y = wrap(o.position.y + Math.sin(this.time * .2 + o.phase) * dt * .22, WORLD.height);
      if (length(delta(o.position, p.position)) < this.size + .9) { this.collect(o); this.orbs.splice(i, 1); }
    }
    // Recycle through the same orb pipeline, including above, behind and after wraps.
    for (let n = 0; n < 5 && this.orbs.length; n++) { this.recycleIndex %= this.orbs.length; const o = this.orbs[this.recycleIndex++]; if (!o.event && o.kind !== 'dropped' && length(delta(o.position, p.position)) > 220) { o.position = this.nearby(145, this.random() > .35); o.age = 0; o.kind = 'drift'; } }
    if (this.orbs.filter(o => !o.event).length < WORLD.orbCount) for (let i = 0; i < 3; i++) this.orb(this.nearby(135, this.random() > .35));
    for (const a of this.asteroids) {
      if (length(delta(a.position, p.position)) > 420) a.position = this.nearby(210, true);
      a.position = wrapped(add(a.position, a.velocity, dt)); a.flash = Math.max(0, a.flash - dt);
      this.collide(a, 'asteroid', previous);
    }
    for (const e of this.enemies) {
      e.flash = Math.max(0, e.flash - dt);
      if (e.respawn > 0) {
        e.respawn = Math.max(0, e.respawn - dt);
        if (e.respawn === 0) {
          if (length(delta(e.home, p.position)) < this.size + e.radius + 15) e.respawn = 5;
          else { e.position = {...e.home}; e.state = 'roam'; e.timer = 2; }
        }
        continue;
      }
      const d = delta(p.position, e.position), distance = length(d);
      e.timer = Math.max(0, (e.timer || 0) - dt);
      if (length(delta(e.position, p.position)) > 480 && this.zone === 1) { e.home = this.nearby(190, true); e.position = {...e.home}; e.state = 'roam'; e.timer = 2; }
      if (e.state === 'windup') {
        if (e.timer <= 0) { e.state = 'lunge'; e.timer = ENEMIES.lungeTime; }
      } else if (e.state === 'lunge') {
        e.position = wrapped(add(e.position, e.direction, dt * ENEMIES.lungeSpeed));
        if (e.timer <= 0) { e.state = 'recovery'; e.timer = ENEMIES.recovery; }
      } else {
        const orbit = {x: e.home.x + Math.sin(this.time * .15 + e.phase) * 12, y: e.home.y + Math.cos(this.time * .23 + e.phase) * 5, z: e.home.z};
        const homeOffset = delta(orbit, e.position);
        e.position = wrapped(add(e.position, homeOffset, Math.min(1, dt * 3 / Math.max(1, length(homeOffset)))));
        if (e.timer <= 0) {
          e.state = 'roam';
          if (this.zone === 1 && distance < ENEMIES.noticeRange) { e.state = 'windup'; e.timer = ENEMIES.windup; e.direction = normalize(d); this.emit('warning', {position: {...e.position}}); }
        }
      }
      e.charging = e.state === 'windup' || e.state === 'lunge';
      this.collide(e, 'enemy', previous);
    }
    this.eventClock -= dt;
    if (this.eventClock <= 0) { this.spawnEvent(); this.eventClock = WORLD.eventInterval; }
    for (const e of this.phenomena) {
      e.age += dt; e.emission -= dt;
      if (e.kind === 'comet' || e.kind === 'shadow') {
        e.position = wrapped(add(e.position, e.velocity, dt));
        if (e.emission <= 0 && e.kind === 'comet') { this.orb(e.position, {event: true, kind: 'comet', value: 7, ttl: 80}); e.emission = .32; }
        if (e.kind === 'shadow' && e.emission <= 0) { for (let i = 0; i < 3; i++) this.orb(add(e.position, {x: (this.random() - .5) * 20, y: (this.random() - .5) * 20, z: (this.random() - .5) * 20}), {event: true, kind: 'shadow', value: 8, ttl: 65}); e.emission = 1.3; }
      }
    }
    this.phenomena = this.phenomena.filter(e => e.age < e.ttl);
    for (const w of this.waves) {
      w.age += dt; w.reach = Math.min(1, w.age / SKILLS.wave.duration) * w.radius;
      for (const [list, type] of [[this.asteroids, 'asteroid'], [this.enemies, 'enemy']]) for (const target of list) {
        if (target.respawn > 0 || w.hit.has(target.id) || length(delta(target.position, w.position)) > w.reach + target.radius) continue;
        w.hit.add(target.id); this.damageTarget(target, SKILLS.wave.damage + this.data.upgrades.pulse * .5, type);
      }
      for (const o of this.orbs) if (!w.orbs.has(o.id) && length(delta(o.position, w.position)) < w.reach + .4) { w.orbs.add(o.id); o.pulled = FLIGHT.captureTime + 1; }
    }
    this.waves = this.waves.filter(w => w.age < SKILLS.wave.duration);
  }
}
