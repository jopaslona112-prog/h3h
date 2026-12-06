import {SAVE_VERSION, COSMETICS, UPGRADES, QUESTS, xpForLevel, WORLD, TALENTS, LANDMARKS, CAMERA, CONTRACTS} from './config.mjs';
const finite = (v, fallback = 0, max = 1e9) => Number.isFinite(v) ? Math.max(0, Math.min(max, v)) : fallback;
export function initialState() {
  return {version: SAVE_VERSION, stardust: 0, xp: 0, level: 1, talentPoints: 0, questCurrency: 0, upgrades: {speed: 0, magnet: 0, efficiency: 0, reactor: 0, laser: 0, shield: 0, dashDrive: 0, pulse: 0, scanner: 0, cruise: 0}, talents: {growth: 0, flow: 0, resonance: 0, explorer: 0}, owned: ['ocean'], equipped: {skin: 'ocean', trail: null, aura: null, ring: null, satellite: null}, claimed: [], stats: {orbs: 0, eventOrbs: 0, asteroids: 0, enemies: 0, time: 0, zones: [0], distance: 0, bestChain: 0, rifts: 0, contracts: 0, dashes: 0, shields: 0, waves: 0, boostDistance: 0, relics: 0, pulses: 0}, position: {x: -155, y: 0, z: 155}, yaw: .35, pitch: 0, discoveries: [], cameraZoom: 1, contract: null, pinnedQuest: null, growth: 0, guided: 0, savedAt: 0};
}
export function validateState(raw) {
  const s = initialState();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return s;
  if (Number(raw.version) > SAVE_VERSION) throw new Error('NEWER_SAVE');
  for (const key of ['stardust', 'talentPoints', 'questCurrency']) s[key] = Math.floor(finite(raw[key]));
  // Keep the original storage key. Removing the retired purchase makes this refund idempotent.
  if (Array.isArray(raw.owned) && raw.owned.includes('avatar')) s.questCurrency += 50;
  s.level = Math.floor(finite(raw.level, 1, 200)) || 1;
  s.xp = finite(raw.xp, 0, xpForLevel(s.level) - .001);
  for (const u of UPGRADES) s.upgrades[u.id] = Math.floor(finite(raw.upgrades?.[u.id], 0, u.max));
  for (const t of TALENTS) s.talents[t.id] = Math.floor(finite(raw.talents?.[t.id], 0, t.max));
  const ids = new Set(COSMETICS.map(c => c.id));
  s.owned = [...new Set(['ocean', ...(Array.isArray(raw.owned) ? raw.owned.filter(id => ids.has(id)) : [])])];
  for (const slot of Object.keys(s.equipped)) {
    const c = COSMETICS.find(c => c.id === raw.equipped?.[slot] && c.slot === slot && s.owned.includes(c.id));
    if (c) s.equipped[slot] = c.id;
  }
  s.claimed = [...new Set(Array.isArray(raw.claimed) ? raw.claimed.filter(id => QUESTS.some(q => q.id === id)) : [])];
  for (const key of ['orbs', 'eventOrbs', 'asteroids', 'enemies', 'time', 'distance', 'bestChain', 'rifts', 'contracts', 'dashes', 'shields', 'waves', 'boostDistance', 'relics', 'pulses']) s.stats[key] = finite(raw.stats?.[key]);
  s.stats.zones = [...new Set([0, ...(Array.isArray(raw.stats?.zones) ? raw.stats.zones.filter(n => Number.isInteger(n) && n >= 0 && n < 4) : [])])];
  for (const a of ['x', 'y', 'z']) if (Number.isFinite(raw.position?.[a])) { const half = a === 'y' ? WORLD.height : WORLD.half; s.position[a] = ((raw.position[a] + half) % (2 * half) + 2 * half) % (2 * half) - half; }
  if (Number.isFinite(raw.yaw)) s.yaw = raw.yaw % (Math.PI * 2);
  if (Number.isFinite(raw.pitch)) s.pitch = Math.max(-1.3, Math.min(1.3, raw.pitch));
  s.growth = finite(raw.growth, 0, WORLD.maxGrowth);
  s.guided = Math.floor(finite(raw.guided, 0, 8));
  s.discoveries = [...new Set(Array.isArray(raw.discoveries) ? raw.discoveries.filter(id => LANDMARKS.some(l => l.id === id)) : [])];
  s.cameraZoom = Number.isFinite(raw.cameraZoom) ? Math.max(CAMERA.min, Math.min(CAMERA.max, raw.cameraZoom)) : CAMERA.default;
  const contract = CONTRACTS.find(c => c.id === raw.contract?.id);
  if (contract) s.contract = {id: contract.id, baseline: Math.min(s.stats[contract.stat], finite(raw.contract.baseline)), tier: Math.floor(finite(raw.contract.tier, 0, 50))};
  s.pinnedQuest = QUESTS.some(q => q.id === raw.pinnedQuest) ? raw.pinnedQuest : null;
  s.savedAt = finite(raw.savedAt);
  return s;
}
export class SaveService {
  constructor(storage) { this.storage = storage; this.key = 'h3h.cosmic3d.v1'; this.backupKey = this.key + '.backup'; this.available = true; this.message = ''; }
  load() {
    let main, backup;
    try { main = this.storage.getItem(this.key); backup = this.storage.getItem(this.backupKey); } catch { this.available = false; this.message = 'Сохранение недоступно в этом браузере'; return initialState(); }
    if (!main && !backup) return initialState();
    for (const text of [main, backup]) {
      if (!text) continue;
      try {
        const raw = JSON.parse(text), s = validateState(raw), messages = [];
        if (text !== main) messages.push('Прогресс восстановлен из резервной копии');
        if (Array.isArray(raw?.owned) && raw.owned.includes('avatar')) messages.push('За убранный облик возвращено 50 жетонов');
        this.message = messages.join('. '); return s;
      }
      catch (e) { if (e.message === 'NEWER_SAVE') { this.available = false; this.message = 'Сохранение создано в более новой версии игры'; return initialState(); } }
    }
    this.available = false; this.message = 'Сохранение повреждено. Оно оставлено без изменений';
    return initialState();
  }
  save(state) {
    if (!this.available) return false;
    try {
      const copy = validateState({...state, savedAt: Date.now()});
      const old = this.storage.getItem(this.key);
      if (old) { try { validateState(JSON.parse(old)); this.storage.setItem(this.backupKey, old); } catch {} }
      this.storage.setItem(this.key, JSON.stringify(copy)); return true;
    } catch { this.message = 'Не удалось сохранить прогресс на устройстве'; return false; }
  }
}
