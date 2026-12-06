/** Unified Explorer Passport — read-only progress aggregation across H3H local worlds. */
import {getCurrentLanguage, normalizeLanguage} from './i18n.mjs';

export const PASSPORT_STORAGE_KEYS = Object.freeze({
  cosmic: 'h3h.cosmic3d.v1',
  cosmicBackup: 'h3h.cosmic3d.v1.backup',
  micro: 'h3h-micro-v1',
  spider: 'spider-nook.pet.v1',
});

const COSMIC_LANDMARK_IDS = new Set(['home', 'garden', 'forge', 'shards', 'echo', 'helix', 'heart', 'edge']);
const COSMIC_TOTAL_BEACONS = COSMIC_LANDMARK_IDS.size; // 8
const COSMIC_TOTAL_QUESTS = 40;

const MICRO_LEVEL_CURVE = [0, 180, 550, 1200, 2300, 4000, 6500];
const MICRO_BIOME_IDS = new Set(['nursery', 'bloom', 'reef', 'venom', 'storm', 'abyss']);
const MICRO_MAX_STAGE = 7;
const MICRO_MAX_BIOMES = MICRO_BIOME_IDS.size; // 6

const MICRO_SKIN_LABELS = Object.freeze({
  ru: {
    axolik: 'Аксолик',
    armored: 'Панцирник',
    lumina: 'Люмина',
    spark: 'Искра',
    leaf: 'Лист',
    amoeba: 'Амёба',
    manta: 'Скат',
    crystal: 'Кристалл',
    jelly: 'Медуза',
  },
  en: {
    axolik: 'Axolik',
    armored: 'Carapace',
    lumina: 'Lumina',
    spark: 'Spark',
    leaf: 'Leaf',
    amoeba: 'Amoeba',
    manta: 'Manta',
    crystal: 'Crystal',
    jelly: 'Jelly',
  },
});

const MICRO_DIET_LABELS = Object.freeze({
  ru: {plant: 'Травоядный', meat: 'Хищник', all: 'Всеядный'},
  en: {plant: 'Herbivore', meat: 'Carnivore', all: 'Omnivore'},
});

const SPIDER_MAX_MOLTS = 8;
const SPIDER_DAY_MS = 864e5;
const SPIDER_STAGE_THRESHOLDS = [
  {xp: 0, days: 0},
  {xp: 20, days: 1},
  {xp: 65, days: 3},
  {xp: 145, days: 7},
];
const SPIDER_SPECIES_LABELS = Object.freeze({
  ru: {jumper: 'Скакун', weaver: 'Кругопряд', funnel: 'Воронковый'},
  en: {jumper: 'Jumping Spider', weaver: 'Orb-Weaver', funnel: 'Funnel-Web'},
});
const SPIDER_STAGE_LABELS = Object.freeze({
  ru: ['Паучонок', 'Юный паук', 'Подросток', 'Взрослый паук'],
  en: ['Spiderling', 'Young Spider', 'Subadult', 'Adult Spider'],
});

export const PASSPORT_RANKS = Object.freeze([
  {id: 'visitor', code: 'ORB-00', ru: 'Гость орбиты', en: 'Orbit Visitor'},
  {id: 'scout', code: 'ORB-01', ru: 'Начинающий пилот', en: 'Orbital Scout'},
  {id: 'cartographer', code: 'ORB-02', ru: 'Звёздный картограф', en: 'Star Cartographer'},
  {id: 'keeper', code: 'ORB-03', ru: 'Хранитель миров', en: 'World Keeper'},
  {id: 'archivist', code: 'ORB-MAX', ru: 'Архивариус H3H', en: 'H3H Archivist'},
]);

function clampInt(value, min, max, fallback = min) {
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(min, Math.min(max, Math.floor(num)));
}

function safeJsonParse(rawText) {
  if (typeof rawText !== 'string' || !rawText.trim()) return null;
  try {
    const parsed = JSON.parse(rawText);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function safeReadStorage(storage, key) {
  if (!storage || typeof storage.getItem !== 'function') return null;
  try {
    return storage.getItem(key);
  } catch {
    return null;
  }
}

function sanitizePetName(rawName) {
  if (typeof rawName !== 'string') return 'Пиксель';
  const cleaned = rawName.replace(/[\u0000-\u001f\u007f<>]/g, '').trim().slice(0, 24);
  return cleaned || 'Пиксель';
}

/**
 * Pure parser for Cosmic 3D saves (`h3h.cosmic3d.v1` + optional `.backup`).
 */
export function parseCosmicSave(rawText, backupText = null) {
  const empty = {
    id: 'cosmic',
    started: false,
    level: 1,
    stardust: 0,
    beacons: 0,
    maxBeacons: COSMIC_TOTAL_BEACONS,
    quests: 0,
    maxQuests: COSMIC_TOTAL_QUESTS,
    orbs: 0,
    savedAt: 0,
    progressPct: 0,
    href: '#cosmic',
  };

  let raw = null;
  for (const candidate of [rawText, backupText]) {
    const parsed = safeJsonParse(candidate);
    if (!parsed) continue;
    if (Number.isFinite(parsed.version) && Number(parsed.version) > 10) continue;
    if (
      Number.isFinite(parsed.level) ||
      Number.isFinite(parsed.stardust) ||
      Number.isFinite(parsed.savedAt) ||
      (parsed.stats && typeof parsed.stats === 'object')
    ) {
      raw = parsed;
      break;
    }
  }
  if (!raw) return empty;

  const level = clampInt(raw.level, 1, 200, 1);
  const stardust = clampInt(raw.stardust, 0, 1e9, 0);
  const beacons = Array.isArray(raw.discoveries)
    ? new Set(raw.discoveries.filter(id => typeof id === 'string' && COSMIC_LANDMARK_IDS.has(id))).size
    : 0;
  const quests = Array.isArray(raw.claimed)
    ? new Set(raw.claimed.filter(id => typeof id === 'string' && id.length > 0)).size
    : 0;
  const orbs = clampInt(raw.stats?.orbs, 0, 1e9, 0);
  const savedAt = clampInt(raw.savedAt, 0, 9e15, 0);

  const hasProgress =
    savedAt > 0 || level > 1 || stardust > 0 || beacons > 0 || quests > 0 || orbs > 0;
  if (!hasProgress) return empty;

  const levelShare = Math.min(1, Math.max(0, level - 1) / 24) * 35;
  const beaconShare = (beacons / COSMIC_TOTAL_BEACONS) * 45;
  const questShare = Math.min(1, quests / 12) * 20;
  const progressPct = Math.max(5, Math.min(100, Math.round(levelShare + beaconShare + questShare)));

  return {
    ...empty,
    started: true,
    level,
    stardust,
    beacons,
    quests: Math.min(COSMIC_TOTAL_QUESTS, quests),
    orbs,
    savedAt,
    progressPct,
  };
}

/**
 * Pure parser for MICRO saves (`h3h-micro-v1`).
 */
export function parseMicroSave(rawText) {
  const empty = {
    id: 'micro',
    started: false,
    stage: 1,
    maxStage: MICRO_MAX_STAGE,
    dna: 0,
    biomes: 0,
    maxBiomes: MICRO_MAX_BIOMES,
    kills: 0,
    eaten: 0,
    diet: 'plant',
    skin: 'spark',
    won: false,
    progressPct: 0,
    href: 'micro.html?from=site',
  };

  const raw = safeJsonParse(rawText);
  if (!raw || ![1, 2, 3].includes(Number(raw.version)) || !raw.p || typeof raw.p !== 'object') {
    return empty;
  }

  const p = raw.p;
  if (!Number.isFinite(Number(p.xp)) || Number(p.xp) < 0 || !Number.isFinite(Number(p.dna)) || Number(p.dna) < 0) {
    return empty;
  }

  const xp = clampInt(p.xp, 0, 1e7, 0);
  const dna = clampInt(p.dna, 0, 1e7, 0);
  const won = Boolean(p.won);
  const derivedStage = MICRO_LEVEL_CURVE.reduce((lvl, threshold, idx) => (xp >= threshold ? idx + 1 : lvl), 1);
  const rawLevel = clampInt(p.level, 1, MICRO_MAX_STAGE, derivedStage);
  const stage = won ? MICRO_MAX_STAGE : Math.max(rawLevel, derivedStage);

  const biomes = Array.isArray(p.biomesSeen)
    ? new Set(p.biomesSeen.filter(id => typeof id === 'string' && MICRO_BIOME_IDS.has(id))).size
    : 1;
  const kills = clampInt(p.kills, 0, 1e7, 0);
  const eaten = clampInt(p.eaten, 0, 1e7, 0);
  const diet = Object.hasOwn(MICRO_DIET_LABELS.ru, p.diet) ? p.diet : 'plant';
  const skin = Object.hasOwn(MICRO_SKIN_LABELS.ru, p.skin) ? p.skin : 'spark';

  const stageShare = (stage / MICRO_MAX_STAGE) * 65;
  const biomeShare = (Math.max(1, biomes) / MICRO_MAX_BIOMES) * 35;
  const progressPct = won ? 100 : Math.max(8, Math.min(99, Math.round(stageShare + biomeShare)));

  return {
    ...empty,
    started: true,
    stage,
    dna,
    biomes: Math.max(1, biomes),
    kills,
    eaten,
    diet,
    skin,
    won,
    progressPct,
  };
}

/**
 * Pure parser for Spider Corner terrarium saves (`spider-nook.pet.v1`).
 */
export function parseSpiderSave(rawText, now = Date.now()) {
  const empty = {
    id: 'spider',
    started: false,
    name: 'Пиксель',
    species: 'jumper',
    stage: 0,
    ageDays: 1,
    molts: 0,
    maxMolts: SPIDER_MAX_MOLTS,
    hunts: 0,
    dewdrops: 0,
    streak: 0,
    trust: 0,
    updatedAt: 0,
    progressPct: 0,
    href: 'spider/',
  };

  const raw = safeJsonParse(rawText);
  if (
    !raw ||
    typeof raw.name !== 'string' ||
    !Number.isFinite(Number(raw.born)) ||
    !Number.isFinite(Number(raw.updated))
  ) {
    return empty;
  }

  const safeNow = Number.isFinite(now) ? now : Date.now();
  const born = Math.max(0, Number(raw.born));
  const updatedAt = Math.max(0, Number(raw.updated));
  const elapsedDays = Math.max(0, (safeNow - born) / SPIDER_DAY_MS);
  const ageDays = Math.min(9999, Math.floor(elapsedDays) + 1);
  const xp = clampInt(raw.xp, 0, 1e7, 0);

  let stage = 0;
  SPIDER_STAGE_THRESHOLDS.forEach((step, idx) => {
    if (xp >= step.xp && elapsedDays >= step.days) stage = idx;
  });

  const species = Object.hasOwn(SPIDER_SPECIES_LABELS.ru, raw.species) ? raw.species : 'jumper';
  const molts = clampInt(raw.molts, 0, SPIDER_MAX_MOLTS, 0);
  const dewdrops = clampInt(raw.dewdrops, 0, 1e9, 0);
  const streak = clampInt(raw.streak, 0, 9999, 0);
  const trust = clampInt(raw.trust, 0, 100, 0);

  let obsHunts = 0;
  if (raw.observations && typeof raw.observations === 'object') {
    for (const val of Object.values(raw.observations)) {
      obsHunts += clampInt(val, 0, 1e7, 0);
    }
  }
  const statFeeds = clampInt(raw.stats?.feeds, 0, 1e7, 0);
  const hunts = Math.max(obsHunts, statFeeds);

  const moltShare = (molts / SPIDER_MAX_MOLTS) * 60;
  const ageShare = (Math.min(7, ageDays) / 7) * 25;
  const careShare = Math.min(1, hunts / 10) * 15;
  const progressPct = Math.max(8, Math.min(100, Math.round(moltShare + ageShare + careShare)));

  return {
    ...empty,
    started: true,
    name: sanitizePetName(raw.name),
    species,
    stage,
    ageDays,
    molts,
    hunts,
    dewdrops,
    streak,
    trust,
    updatedAt,
    progressPct,
  };
}

/**
 * Computes overall explorer rank based on active worlds and completion score.
 */
export function computeExplorerRank(summary) {
  const activeWorlds = clampInt(summary?.activeWorlds, 0, 3, 0);
  const overallScore = clampInt(summary?.overallScore, 0, 100, 0);

  if (activeWorlds === 0) return PASSPORT_RANKS[0];
  if (activeWorlds === 1) return PASSPORT_RANKS[1];
  if (activeWorlds === 2) return PASSPORT_RANKS[2];
  if (overallScore >= 80) return PASSPORT_RANKS[4];
  return PASSPORT_RANKS[3];
}

/**
 * Reads all supported H3H world saves from `storage` (read-only) and returns a unified summary.
 */
export function collectExplorerPassport(storage, now = Date.now()) {
  const cosmic = parseCosmicSave(
    safeReadStorage(storage, PASSPORT_STORAGE_KEYS.cosmic),
    safeReadStorage(storage, PASSPORT_STORAGE_KEYS.cosmicBackup),
  );
  const micro = parseMicroSave(safeReadStorage(storage, PASSPORT_STORAGE_KEYS.micro));
  const spider = parseSpiderSave(safeReadStorage(storage, PASSPORT_STORAGE_KEYS.spider), now);

  const worlds = [cosmic, micro, spider];
  const activeWorlds = worlds.filter(world => world.started).length;
  const totalWorlds = worlds.length;
  const overallScore = Math.round(worlds.reduce((sum, w) => sum + w.progressPct, 0) / totalWorlds);
  const rank = computeExplorerRank({activeWorlds, overallScore});

  return {
    activeWorlds,
    totalWorlds,
    overallScore,
    rank,
    cosmic,
    micro,
    spider,
    worlds,
  };
}

function formatNumber(n, lang) {
  const num = Number.isFinite(Number(n)) ? Math.floor(Number(n)) : 0;
  try {
    return new Intl.NumberFormat(lang === 'en' ? 'en-US' : 'ru-RU').format(num);
  } catch {
    return String(num);
  }
}

function ruPlural(n, one, few, many) {
  const mod100 = Math.abs(n) % 100;
  const mod10 = mod100 % 10;
  if (mod100 > 10 && mod100 < 20) return many;
  if (mod10 === 1) return one;
  if (mod10 >= 2 && mod10 <= 4) return few;
  return many;
}

/**
 * Formats localized RU / EN display strings for the Explorer Passport UI.
 */
export function formatPassportCopy(summary, lang = 'ru') {
  const safeLang = normalizeLanguage(lang) || 'ru';
  const isEn = safeLang === 'en';
  const activePad = String(summary.activeWorlds).padStart(2, '0');
  const totalPad = String(summary.totalWorlds).padStart(2, '0');

  // Cosmic 3D entry
  const c = summary.cosmic;
  const cosmicCard = c.started
    ? {
        id: 'cosmic',
        index: '01',
        worldName: 'COSMIC 3D',
        action: isEn ? 'Continue' : 'Продолжить',
        primary: isEn ? `Lv. ${c.level}` : `Ур. ${c.level}`,
        primaryUnit: isEn ? 'planet' : 'планета',
        meta: isEn
          ? `${c.beacons} / ${c.maxBeacons} beacons · ${formatNumber(c.stardust, safeLang)} dust`
          : `${c.beacons} / ${c.maxBeacons} маяков · ${formatNumber(c.stardust, safeLang)} пыли`,
        progressPct: c.progressPct,
        started: true,
        href: c.href,
        aria: isEn
          ? `Cosmic 3D — Level ${c.level}, ${c.beacons} of ${c.maxBeacons} beacons`
          : `Cosmic 3D — уровень ${c.level}, ${c.beacons} из ${c.maxBeacons} маяков`,
      }
    : {
        id: 'cosmic',
        index: '01',
        worldName: 'COSMIC 3D',
        action: isEn ? 'Start' : 'Начать',
        primary: isEn ? 'Uncharted' : 'Не открыт',
        primaryUnit: '',
        meta: isEn ? 'Gather starlight · 8 beacons awaiting' : 'Собери первый свет · 8 маяков ждут',
        progressPct: 0,
        started: false,
        href: c.href,
        aria: isEn ? 'Start Cosmic 3D' : 'Начать Cosmic 3D',
      };

  // MICRO entry
  const m = summary.micro;
  const skinLabel = MICRO_SKIN_LABELS[safeLang][m.skin] || m.skin;
  const dietLabel = MICRO_DIET_LABELS[safeLang][m.diet] || m.diet;
  const microCard = m.started
    ? {
        id: 'micro',
        index: '02',
        worldName: isEn ? 'MICRO' : 'МИКРО',
        action: isEn ? 'Continue' : 'Продолжить',
        primary: isEn ? `Stage ${m.stage} / ${m.maxStage}` : `Этап ${m.stage} / ${m.maxStage}`,
        primaryUnit: m.won ? (isEn ? 'apex' : 'финал') : skinLabel,
        meta: isEn
          ? `${m.biomes} / ${m.maxBiomes} biomes · ${formatNumber(m.dna, safeLang)} DNA · ${dietLabel}`
          : `${m.biomes} / ${m.maxBiomes} биомов · ${formatNumber(m.dna, safeLang)} ДНК · ${dietLabel}`,
        progressPct: m.progressPct,
        started: true,
        href: m.href,
        aria: isEn
          ? `MICRO — Stage ${m.stage} of ${m.maxStage}, ${m.dna} DNA`
          : `МИКРО — этап ${m.stage} из ${m.maxStage}, ${m.dna} ДНК`,
      }
    : {
        id: 'micro',
        index: '02',
        worldName: isEn ? 'MICRO' : 'МИКРО',
        action: isEn ? 'Start' : 'Начать',
        primary: isEn ? 'Dormant cell' : 'Ждёт старта',
        primaryUnit: '',
        meta: isEn ? '7 evolution stages · 6 biomes' : '7 этапов эволюции · 6 биомов',
        progressPct: 0,
        started: false,
        href: m.href,
        aria: isEn ? 'Start MICRO' : 'Начать МИКРО',
      };

  // Spider Corner entry
  const s = summary.spider;
  const petDisplayName = isEn && s.name === 'Пиксель' ? 'Pixel' : s.name;
  const speciesLabel = SPIDER_SPECIES_LABELS[safeLang][s.species] || s.species;
  const stageLabel = SPIDER_STAGE_LABELS[safeLang][s.stage] || SPIDER_STAGE_LABELS[safeLang][0];
  const huntWord = isEn
    ? s.hunts === 1
      ? 'hunt'
      : 'hunts'
    : ruPlural(s.hunts, 'охота', 'охоты', 'охот');
  const spiderCard = s.started
    ? {
        id: 'spider',
        index: '03',
        worldName: isEn ? 'SPIDER CORNER' : 'ПАУЧИЙ УГОЛОК',
        action: isEn ? 'Visit' : 'Заглянуть',
        primary: petDisplayName,
        primaryUnit: isEn ? `Day ${s.ageDays}` : `День ${s.ageDays}`,
        meta: isEn
          ? `${speciesLabel} · ${s.molts} / ${s.maxMolts} molts · ${formatNumber(s.hunts, safeLang)} ${huntWord}`
          : `${speciesLabel} · ${s.molts} / ${s.maxMolts} линек · ${formatNumber(s.hunts, safeLang)} ${huntWord}`,
        progressPct: s.progressPct,
        started: true,
        href: s.href,
        aria: isEn
          ? `Spider Corner — ${petDisplayName}, Day ${s.ageDays}, ${stageLabel}`
          : `Паучий уголок — ${petDisplayName}, день ${s.ageDays}, ${stageLabel}`,
      }
    : {
        id: 'spider',
        index: '03',
        worldName: isEn ? 'SPIDER CORNER' : 'ПАУЧИЙ УГОЛОК',
        action: isEn ? 'Start' : 'Завести',
        primary: isEn ? 'Empty terrarium' : 'Террариум пуст',
        primaryUnit: '',
        meta: isEn ? 'Adopt a spider · feed & watch it molt' : 'Заведи паучка · корми и наблюдай за линькой',
        progressPct: 0,
        started: false,
        href: s.href,
        aria: isEn ? 'Open Spider Corner terrarium' : 'Открыть Паучий уголок',
      };

  return {
    kicker: isEn
      ? `EXPLORER PASSPORT · ${summary.rank.code}`
      : `ПАСПОРТ ИССЛЕДОВАТЕЛЯ · ${summary.rank.code}`,
    rankTitle: isEn ? summary.rank.en : summary.rank.ru,
    summaryLine: isEn
      ? `ACTIVE WORLDS ${activePad} / ${totalPad} · INDEX ${summary.overallScore}%`
      : `АКТИВНЫЕ МИРЫ ${activePad} / ${totalPad} · ИНДЕКС ${summary.overallScore}%`,
    note: isEn
      ? 'Read locally from your browser saves · nothing leaves this device'
      : 'Собрано из сохранений этого браузера · ничего не отправляется на сервер',
    refreshLabel: isEn ? 'Sync' : 'Обновить',
    refreshTitle: isEn ? 'Re-read local game saves' : 'Перечитать локальные сохранения игр',
    overallScore: summary.overallScore,
    cards: [cosmicCard, microCard, spiderCard],
  };
}

/**
 * Safely renders the Explorer Passport into its DOM container using `.textContent` only.
 */
export function renderExplorerPassport(container, summary, lang = 'ru') {
  if (!container) return;
  const copy = formatPassportCopy(summary, lang);

  const kickerEl = container.querySelector('#passportKicker');
  const titleEl = container.querySelector('#passportTitle');
  const summaryEl = container.querySelector('#passportSummary');
  const overallFillEl = container.querySelector('#passportOverallFill');
  const noteEl = container.querySelector('#passportNote');
  const refreshBtn = container.querySelector('#passportRefresh');
  const refreshTextEl = container.querySelector('#passportRefreshText');
  const gridEl = container.querySelector('#passportGrid');

  if (kickerEl) kickerEl.textContent = copy.kicker;
  if (titleEl) titleEl.textContent = copy.rankTitle;
  if (summaryEl) summaryEl.textContent = copy.summaryLine;
  if (overallFillEl) overallFillEl.style.width = `${copy.overallScore}%`;
  if (noteEl) noteEl.textContent = copy.note;
  if (refreshBtn) refreshBtn.setAttribute('title', copy.refreshTitle);
  if (refreshTextEl) refreshTextEl.textContent = copy.refreshLabel;

  container.dataset.activeWorlds = String(summary.activeWorlds);

  if (!gridEl) return;
  const doc = container.ownerDocument;
  gridEl.replaceChildren();

  for (const card of copy.cards) {
    const link = doc.createElement('a');
    link.className = `passport-world${card.started ? ' is-started' : ' is-empty'}`;
    link.href = card.href;
    link.dataset.passportWorld = card.id;
    link.setAttribute('aria-label', card.aria);

    const topRow = doc.createElement('div');
    topRow.className = 'passport-world-head';

    const label = doc.createElement('span');
    label.className = 'passport-world-id';
    label.textContent = `${card.index} · ${card.worldName}`;

    const action = doc.createElement('span');
    action.className = 'passport-world-action';
    action.textContent = `${card.action} ↗`;

    topRow.append(label, action);

    const metricRow = doc.createElement('div');
    metricRow.className = 'passport-world-metric';

    const primary = doc.createElement('strong');
    primary.className = 'passport-world-value';
    primary.textContent = card.primary;
    metricRow.append(primary);

    if (card.primaryUnit) {
      const unit = doc.createElement('span');
      unit.className = 'passport-world-unit';
      unit.textContent = card.primaryUnit;
      metricRow.append(unit);
    }

    const meta = doc.createElement('p');
    meta.className = 'passport-world-meta';
    meta.textContent = card.meta;

    const track = doc.createElement('div');
    track.className = 'passport-meter';
    track.setAttribute('aria-hidden', 'true');

    const fill = doc.createElement('span');
    fill.className = 'passport-meter-fill';
    fill.style.width = `${card.progressPct}%`;
    track.append(fill);

    link.append(topRow, metricRow, meta, track);
    gridEl.append(link);
  }
}

export function initExplorerPassport() {
  if (typeof document === 'undefined' || typeof window === 'undefined') return null;
  const container = document.getElementById('explorerPassport');
  if (!container) return null;

  const getStorage = () => {
    try {
      return window.localStorage;
    } catch {
      return null;
    }
  };

  let latestSnapshot = null;
  const refresh = (langOverride) => {
    const lang = normalizeLanguage(langOverride) || getCurrentLanguage() || 'ru';
    latestSnapshot = collectExplorerPassport(getStorage(), Date.now());
    renderExplorerPassport(container, latestSnapshot, lang);
    return latestSnapshot;
  };

  refresh();

  window.addEventListener('h3h:langchange', (event) => {
    refresh(event?.detail?.lang);
  });
  window.addEventListener('h3h:passport-refresh', () => refresh());
  window.addEventListener('storage', (event) => {
    if (
      !event.key ||
      event.key === PASSPORT_STORAGE_KEYS.cosmic ||
      event.key === PASSPORT_STORAGE_KEYS.cosmicBackup ||
      event.key === PASSPORT_STORAGE_KEYS.micro ||
      event.key === PASSPORT_STORAGE_KEYS.spider
    ) {
      refresh();
    }
  });
  window.addEventListener('focus', () => refresh());
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) refresh();
  });

  const c3Exit = document.getElementById('c3exit');
  if (c3Exit) {
    c3Exit.addEventListener('click', () => window.setTimeout(() => refresh(), 120));
  }
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) refresh();
    }, {threshold: 0.15});
    observer.observe(container);
  }

  const refreshBtn = container.querySelector('#passportRefresh');
  if (refreshBtn) {
    refreshBtn.addEventListener('click', () => {
      refresh();
      refreshBtn.classList.remove('is-spinning');
      void refreshBtn.offsetWidth;
      refreshBtn.classList.add('is-spinning');
      window.setTimeout(() => refreshBtn.classList.remove('is-spinning'), 420);
    });
  }

  const api = {
    refresh,
    getSnapshot: () => latestSnapshot,
  };
  window.__H3H_PASSPORT__ = api;
  return api;
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initExplorerPassport, {once: true});
  } else {
    initExplorerPassport();
  }
}
