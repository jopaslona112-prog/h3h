const DAY_MS = 86400000;
const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

export const BUG_SHOP_PRICES = {
  fly: {qty: 3, cost: 8},
  cricket: {qty: 2, cost: 12},
  worm: {qty: 2, cost: 15},
  beetle: {qty: 2, cost: 14}
};

export const DECOR_SHOP_COSTS = {
  crystals: 18,
  cairn: 12,
  succulents: 16,
  lantern: 24,
  shell: 14
};

export const MORPH_SHOP_COSTS = {
  classic: 0,
  amber: 20,
  royal: 28,
  frost: 35
};

export const QUEST_TEMPLATES = [
  {id: 'feed', title: 'Сытная охота', detail: 'Покорми паучка 1 раз', target: 1, rewardDew: 14, rewardBug: 'cricket', stat: 'feeds'},
  {id: 'mist', title: 'Утренняя роса', detail: 'Опрыскай мох в террариуме', target: 1, rewardDew: 10, rewardBug: 'fly', stat: 'mists'},
  {id: 'care', title: 'Тёплая забота', detail: 'Погладь или поиграй 2 раза', target: 2, rewardDew: 12, rewardBug: 'fly', stat: 'cares'},
  {id: 'clean', title: 'Чистый уголок', detail: 'Уберись в террариуме', target: 1, rewardDew: 10, rewardBug: 'beetle', stat: 'cleans'},
  {id: 'minigame', title: 'Ловец огоньков', detail: 'Сыграй в «Огоньки»', target: 1, rewardDew: 16, rewardBug: 'worm', stat: 'minigames'}
];

export const ACHIEVEMENTS = [
  {id: 'first_hunt', title: 'Первая добыча', detail: 'Понаблюдай за первой успешной охотой', rewardDew: 15, check: (p) => totalHunts(p) >= 1},
  {id: 'master_hunter', title: 'Мастер охоты', detail: 'Проведи 5 успешных охот', rewardDew: 30, check: (p) => totalHunts(p) >= 5},
  {id: 'first_molt', title: 'Новый панцирь', detail: 'Доведи паучка до первой линьки', rewardDew: 25, check: (p) => (p.molts || 0) >= 1},
  {id: 'rainmaker', title: 'Хранитель росы', detail: 'Опрыскай террариум 3 раза', rewardDew: 15, check: (p) => (p.stats?.mists || 0) >= 3},
  {id: 'tidy_home', title: 'Безупречный уют', detail: 'Уберись в террариуме 2 раза', rewardDew: 15, check: (p) => (p.stats?.cleans || 0) >= 2},
  {id: 'best_friend', title: 'Лучший друг', detail: 'Подними доверие до 60+', rewardDew: 25, check: (p) => (p.trust || 0) >= 60},
  {id: 'joy_spark', title: 'Радостный нрав', detail: 'Подними настроение до 85+', rewardDew: 20, check: (p) => (p.moodScore || 0) >= 85},
  {id: 'firefly_pro', title: 'Ловец светлячков', detail: 'Набери 5+ очков в игре «Огоньки»', rewardDew: 20, check: (p) => (p.stats?.bestMiniScore || 0) >= 5},
  {id: 'decorator', title: 'Архитектор мха', detail: 'Измени оформление террариума 3 раза', rewardDew: 20, check: (p) => (p.stats?.decorChanges || 0) >= 3},
  {id: 'all_species', title: 'Натуралист', detail: 'Понаблюдай за охотой всех 3 видов', rewardDew: 40, check: (p) => (p.observations?.jumper || 0) > 0 && (p.observations?.weaver || 0) > 0 && (p.observations?.funnel || 0) > 0}
];

function totalHunts(pet) {
  const o = pet?.observations || {};
  return (o.jumper || 0) + (o.weaver || 0) + (o.funnel || 0);
}

function hashDay(dateKey) {
  let h = 2166136261;
  const s = String(dateKey || '2026-01-01');
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

export function buildDailyQuests(dateKey) {
  const seed = hashDay(dateKey);
  const picked = [];
  // Always include feed + 2 rotating care quests
  picked.push(QUEST_TEMPLATES[0]);
  const pool = QUEST_TEMPLATES.slice(1);
  const idxA = seed % pool.length;
  const idxB = (idxA + 1 + ((seed >> 3) % (pool.length - 1))) % pool.length;
  picked.push(pool[idxA], pool[idxB]);
  return picked.map((q) => ({
    id: q.id,
    title: q.title,
    detail: q.detail,
    target: q.target,
    progress: 0,
    rewardDew: q.rewardDew,
    rewardBug: q.rewardBug,
    claimed: false
  }));
}

export function normalizeTamagotchi(pet, dateKey = '') {
  if (!pet || typeof pet !== 'object') return pet;
  if (!Number.isFinite(pet.hydration)) pet.hydration = 78;
  pet.hydration = clamp(pet.hydration, 0, 100);

  if (!Number.isFinite(pet.cleanliness)) pet.cleanliness = 88;
  pet.cleanliness = clamp(pet.cleanliness, 0, 100);

  if (typeof pet.lampOn !== 'boolean') pet.lampOn = false;
  if (!Number.isFinite(pet.dewdrops)) pet.dewdrops = 28;
  pet.dewdrops = Math.max(0, Math.round(pet.dewdrops));

  if (!Number.isFinite(pet.lastMistAt)) pet.lastMistAt = 0;
  if (!Number.isFinite(pet.lastCleanAt)) pet.lastCleanAt = 0;

  if (!pet.stats || typeof pet.stats !== 'object') {
    pet.stats = {feeds: 0, mists: 0, cleans: 0, cares: 0, minigames: 0, bestMiniScore: 0, decorChanges: 0};
  } else {
    for (const k of ['feeds', 'mists', 'cleans', 'cares', 'minigames', 'bestMiniScore', 'decorChanges']) {
      if (!Number.isFinite(pet.stats[k])) pet.stats[k] = 0;
    }
  }

  if (!Array.isArray(pet.unlockedDecor)) {
    pet.unlockedDecor = ['mushrooms', 'driftwood', 'ferns', 'fireflies', 'waterdish'];
  }
  if (!Array.isArray(pet.unlockedMorphs)) {
    pet.unlockedMorphs = ['classic'];
  }
  if (!Array.isArray(pet.achievements)) {
    pet.achievements = [];
  }

  if (dateKey && pet.questDate !== dateKey) {
    pet.questDate = dateKey;
    pet.dailyQuests = buildDailyQuests(dateKey);
  } else if (!Array.isArray(pet.dailyQuests) || pet.dailyQuests.length === 0) {
    pet.questDate = dateKey || pet.questDate || 'day-1';
    pet.dailyQuests = buildDailyQuests(pet.questDate);
  }

  return pet;
}

export function applyPassiveTamagotchiDecay(pet, elapsedMs) {
  normalizeTamagotchi(pet);
  const dtDays = clamp((Number(elapsedMs) || 0) / DAY_MS, 0, 14);
  if (dtDays <= 0) return pet;

  // Heat lamp gently dries moss slightly faster while boosting energy recovery
  const dryRate = pet.lampOn ? 32 : 24;
  pet.hydration = clamp(pet.hydration - dtDays * dryRate, 10, 100);
  pet.cleanliness = clamp(pet.cleanliness - dtDays * 17, 15, 100);
  if (pet.lampOn) {
    pet.energy = clamp((pet.energy || 0) + dtDays * 18, 0, 100);
  }
  return pet;
}

export function computeMicroclimate(pet) {
  const biome = pet?.biome || 'forest';
  const night = pet?.lighting === 'night';
  const lamp = !!pet?.lampOn;
  const baseTemp = biome === 'amber' ? 23.4 : biome === 'moon' ? 19.6 : 21.8;
  const tempC = Number((baseTemp + (night ? -1.8 : 0.8) + (lamp ? 3.8 : 0)).toFixed(1));
  const humidity = Math.round(clamp((pet?.hydration ?? 78) * 0.85 + (biome === 'forest' ? 12 : biome === 'moon' ? 8 : 2), 24, 96));

  const tempIdeal = tempC >= 20 && tempC <= 27;
  const humIdeal = humidity >= 52 && humidity <= 90;
  const comfort =
    tempIdeal && humIdeal
      ? 'Идеальный климат'
      : humidity < 52
        ? 'Суховато — опрыскай мох'
        : tempC < 20
          ? 'Прохладно — включи лампу'
          : 'Тепло и уютно';

  return {tempC, humidity, comfort, tempIdeal, humIdeal};
}

export function computeOverallHealth(pet) {
  const h = clamp(pet?.hunger ?? 56, 0, 100);
  const hyd = clamp(pet?.hydration ?? 78, 0, 100);
  const cln = clamp(pet?.cleanliness ?? 88, 0, 100);
  const eng = clamp(pet?.energy ?? 82, 0, 100);
  const mood = clamp(pet?.moodScore ?? 60, 0, 100);
  return Math.round(h * 0.30 + hyd * 0.24 + cln * 0.18 + eng * 0.14 + mood * 0.14);
}

export function recordQuestProgress(pet, questId, amount = 1) {
  if (!pet || !Array.isArray(pet.dailyQuests)) return;
  for (const q of pet.dailyQuests) {
    if (q.id === questId && !q.claimed) {
      q.progress = Math.min(q.target, (q.progress || 0) + amount);
    }
  }
}

export function evaluateAchievements(pet) {
  normalizeTamagotchi(pet);
  const newlyUnlocked = [];
  for (const ach of ACHIEVEMENTS) {
    if (pet.achievements.includes(ach.id)) continue;
    if (ach.check(pet)) {
      pet.achievements.push(ach.id);
      pet.dewdrops += ach.rewardDew;
      newlyUnlocked.push(ach);
    }
  }
  return newlyUnlocked;
}

export function getTamagotchiSummary(pet) {
  normalizeTamagotchi(pet);
  const micro = computeMicroclimate(pet);
  const health = computeOverallHealth(pet);
  const litterCount = pet.cleanliness >= 85 ? 0 : Math.min(8, Math.ceil((85 - pet.cleanliness) / 10));
  const claimableQuests = pet.dailyQuests.filter((q) => !q.claimed && q.progress >= q.target).length;

  return {
    hydration: Math.round(pet.hydration),
    cleanliness: Math.round(pet.cleanliness),
    health,
    lampOn: !!pet.lampOn,
    dewdrops: pet.dewdrops,
    microclimate: micro,
    litterCount,
    dailyQuests: pet.dailyQuests,
    claimableQuests,
    achievements: pet.achievements,
    achievementList: ACHIEVEMENTS.map((a) => ({
      id: a.id,
      title: a.title,
      detail: a.detail,
      rewardDew: a.rewardDew,
      unlocked: pet.achievements.includes(a.id)
    })),
    unlockedDecor: pet.unlockedDecor,
    unlockedMorphs: pet.unlockedMorphs,
    stats: pet.stats
  };
}
