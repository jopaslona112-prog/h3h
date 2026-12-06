/** RU / EN localization dictionary and DOM helpers for Cosmic 3D. */
import {normalizeLanguage, resolveBrowserLanguage} from '../lang-core.mjs';

export function getCosmicLang() {
  if (typeof document !== 'undefined') {
    const htmlLang = normalizeLanguage(document.documentElement?.lang);
    if (htmlLang) return htmlLang;
  }
  return resolveBrowserLanguage();
}

export function formatCosmicNumber(n, lang = getCosmicLang()) {
  const safe = normalizeLanguage(lang) || 'ru';
  return Math.floor(Number(n) || 0).toLocaleString(safe === 'en' ? 'en-US' : 'ru-RU');
}

export const COSMIC_ZONES_EN = {
  0: {name: 'Azure Cradle', short: 'Cradle', mood: 'Calm currents and your first orbs'},
  1: {name: 'Amber Rift', short: 'Rift', mood: 'Asteroids and cosmic wanderers'},
  2: {name: 'Violet Tide', short: 'Tide', mood: 'Spirals and musical swells'},
  3: {name: 'Rose Silence', short: 'Silence', mood: 'A heart of stars and quiet orbits'},
};

export const COSMIC_SKILLS_EN = {
  dash: 'Dash',
  laser: 'Laser',
  shield: 'Shield',
  wave: 'Wave',
  boost: 'Boost',
};

export const COSMIC_UPGRADES_EN = {
  speed: {name: 'Speed', detail: '+12% flight speed per rank'},
  magnet: {name: 'Magnet', detail: '+2 m orb pull radius per rank'},
  reactor: {name: 'Reactor', detail: '−5% skill cooldown per rank'},
  laser: {name: 'Laser Focus', detail: '+0.5 laser damage per rank'},
  shield: {name: 'Shell', detail: '+0.6 s shield duration per rank'},
  efficiency: {name: 'Harvest', detail: '+25% stardust per orb'},
  dashDrive: {name: 'Impulse Drive', detail: '+0.035 s dash and −4% dash cooldown per rank'},
  pulse: {name: 'Wave Resonator', detail: '+3 m wave radius and +0.5 damage per rank'},
  scanner: {name: 'Deep Scanner', detail: '+3 m scan radius and −0.2 s beacon & relic scan time'},
  cruise: {name: 'Cruise Engine', detail: '+7% boosted flight speed per rank'},
};

export const COSMIC_TALENTS_EN = {
  growth: {name: 'Planet Core', detail: 'More permanent planet growth per level'},
  flow: {name: 'Music Flow', detail: '+8% XP per rank'},
  resonance: {name: 'Rhythm Memory', detail: '+0.5 s before an orb chain resets'},
  explorer: {name: 'Explorer', detail: '+10% stardust from beacons and expeditions'},
};

export const COSMIC_QUESTS_EN = {
  first_light: {title: 'First Light', description: 'Gather 20 orbs'},
  grow: {title: 'Little Planet', description: 'Reach level 3'},
  current: {title: 'Starlight Current', description: 'Gather 100 orbs'},
  explorer: {title: 'Beyond the Horizon', description: 'Visit 2 zones'},
  event: {title: 'Rare Phenomenon', description: 'Gather 15 event orbs'},
  asteroids: {title: 'Stone and Light', description: 'Break 3 asteroids'},
  universe: {title: 'Four Moods', description: 'Visit all 4 zones'},
  wanderer: {title: 'Peaceful Drifter', description: 'Spend 7 minutes in space'},
  light_500: {title: 'Star Garden', description: 'Gather 500 orbs'},
  level_10: {title: 'Your Own Gravity', description: 'Reach level 10'},
  echo_one: {title: 'First Echo', description: 'Scan one beacon'},
  echo_four: {title: 'Memory of Space', description: 'Scan four beacons'},
  echo_all: {title: 'Atlas of Orbit', description: 'Scan all eight beacons'},
  distance_5k: {title: 'Distant Light', description: 'Fly 5,000 meters'},
  distance_20k: {title: 'Deep Space', description: 'Fly 20,000 meters'},
  resonance_30: {title: 'Catch the Rhythm', description: 'Build a chain of 30 orbs'},
  resonance_80: {title: 'Harmony', description: 'Build a chain of 80 orbs'},
  event_150: {title: 'Phenomenon Chaser', description: 'Gather 150 event orbs'},
  rift: {title: 'Through the Rift', description: 'Complete one spatial rift route'},
  rift_5: {title: 'Navigator', description: 'Complete five spatial rifts'},
  contracts_3: {title: 'Starlight Errands', description: 'Complete three expeditions'},
  rocks_30: {title: 'Light in Stone', description: 'Break 30 asteroids'},
  wanderers_10: {title: 'Quiet Sector', description: 'Defeat 10 wanderers'},
  level_25: {title: 'Little Universe', description: 'Reach level 25'},
  dash_10: {title: 'Second Wind', description: 'Perform 10 dashes'},
  dash_100: {title: 'At Light’s Edge', description: 'Perform 100 dashes'},
  shield_10: {title: 'Under Cover', description: 'Activate your shield 10 times'},
  wave_20: {title: 'Ripples in Space', description: 'Release 20 waves'},
  boost_5k: {title: 'Tailwind', description: 'Fly 5,000 m while boosting'},
  relic_1: {title: 'Forgotten Signal', description: 'Scan one relic'},
  relic_5: {title: 'Archivist', description: 'Scan five relics'},
  pulses_3: {title: 'Listening to the Pulsar', description: 'Catch 3 pulsar pulses with your shield'},
  pulses_20: {title: 'Star Heartbeat', description: 'Catch 20 pulsar pulses with your shield'},
  orbs_2000: {title: 'Sea of Lights', description: 'Gather 2,000 orbs'},
  orbs_10000: {title: 'Constellations Within', description: 'Gather 10,000 orbs'},
  level_40: {title: 'Sovereign Gravity', description: 'Reach level 40'},
  contracts_15: {title: 'Cosmic Trust', description: 'Complete 15 expeditions'},
  distance_100k: {title: 'The Far Side', description: 'Fly 100,000 meters'},
  chain_150: {title: 'Perfect Melody', description: 'Build a chain of 150 orbs'},
  enemies_50: {title: 'Orbit Guardian', description: 'Defeat 50 wanderers'},
};

export const COSMIC_COSMETICS_EN = {
  ocean: {name: 'Ocean', description: 'Your first planet'},
  violet: {name: 'Amethyst', description: 'Luminous lilac surface'},
  solar: {name: 'Solar', description: 'Warm planet with golden clouds'},
  stardust: {name: 'Stardust Trail', description: 'Sparks drifting behind your planet'},
  aurora: {name: 'Northern Lights', description: 'Soft glowing aura around your planet'},
  saturn: {name: 'Saturn Rings', description: 'Two luminous rings'},
  moon: {name: 'Little Moon', description: 'A tiny satellite on its own orbit'},
  magma: {name: 'Magma', description: 'Glowing fissures across a dark crust'},
  glacier: {name: 'Glacier World', description: 'Crystalline facets and icy veins'},
  jupiter: {name: 'Gas Giant', description: 'Cloud bands and gentle storms'},
  luna: {name: 'Moonstone', description: 'Craters across a silvery surface'},
  obsidian: {name: 'Obsidian', description: 'Dark crust laced with amethyst veins'},
  aurora_planet: {name: 'Polar Night', description: 'Drifting ribbons of polar aurora'},
  dune: {name: 'Dune', description: 'Terracotta waves of a desert world'},
  pearl: {name: 'Pearl', description: 'Soft pearlescent sheen'},
  nebula: {name: 'Nebula', description: 'Clouds of starlight beneath the shell'},
  h3h_core: {name: 'H3H Core', description: 'Dark planet with deep crimson rifts'},
  ember: {name: 'Comet Trail', description: 'Warm ember sparks behind your planet'},
  violet_trail: {name: 'Nebula Dust', description: 'Violet starlight ribbon'},
  rose_aura: {name: 'Rose Dawn', description: 'Calm rose-tinted halo'},
  halo: {name: 'Ice Rings', description: 'Cool luminous rings'},
  ruby_moon: {name: 'Ruby Moon', description: 'Crimson satellite in personal orbit'},
  eclipse: {name: 'Eclipse', description: 'Jet-black surface with lilac arcs'},
  verdant: {name: 'Living World', description: 'Emerald continents and drifting clouds'},
  storm: {name: 'Ion Storm', description: 'Running electric filaments'},
  honey: {name: 'Amber Glass', description: 'Translucent layers of golden light'},
  marble: {name: 'Marble', description: 'Pale crust with graphite swirls'},
  circuit: {name: 'Synthesis', description: 'Grid of glowing meridians'},
  roseworld: {name: 'Sakura', description: 'Dusty rose clouds'},
  singularity: {name: 'Singularity', description: 'Spinning spirals deep within'},
  silver_trail: {name: 'Silver Thread', description: 'Cool shimmering trail'},
  dusk_aura: {name: 'Dusk', description: 'Soft violet halo'},
  copper_ring: {name: 'Copper Orbit', description: 'Warm copper rings'},
  ice_moon: {name: 'Ice Moon', description: 'Pale blue companion moon'},
};

export const COSMIC_LANDMARKS_EN = {
  home: 'Beacon of First Light',
  garden: 'Constellation Garden',
  forge: 'Amber Forge',
  shards: 'Shard Archive',
  echo: 'Nebula Echo',
  helix: 'Double Helix',
  heart: 'Heart of Silence',
  edge: 'Distant Flame',
};

export const COSMIC_CONTRACTS_EN = {
  gather: {name: 'Light Harvest', description: 'Gather orbs'},
  salvage: {name: 'Star Prospector', description: 'Break asteroids'},
  event: {name: 'Following the Comet', description: 'Gather event orbs'},
  journey: {name: 'Long Crossing', description: 'Fly meters'},
  patrol: {name: 'Quiet Orbit', description: 'Defeat wanderers'},
  signals: {name: 'Signal Hunt', description: 'Scan relics'},
  jump: {name: 'Drive Test', description: 'Perform dashes'},
};

export const COSMIC_EVENTS_EN = {
  comet: 'Comet',
  orbit: 'Orbital Spiral',
  shadow: 'Cosmic Shadow',
  dna: 'Starlight DNA',
  aurora: 'Polar Stream',
  meteor: 'Meteor Garden',
  bloom: 'Starlight Bloom',
  rift: 'Spatial Rift',
  pulsar: 'Singing Pulsar',
  relic: 'Forgotten Signal',
};

export const COSMIC_TRACKS_EN = {
  dawn: 'First Light',
  amber: 'Warm Orbit',
  nebula: 'Inside the Nebula',
  hush: 'Rose Hour',
  night: 'Night Flight',
  pulse: 'Distant World Pulse',
};

export function cosmicZone(zoneObj, lang = getCosmicLang()) {
  if (!zoneObj) return {name: '', short: '', mood: ''};
  if (lang === 'en' && COSMIC_ZONES_EN[zoneObj.id]) {
    return {...zoneObj, ...COSMIC_ZONES_EN[zoneObj.id]};
  }
  return zoneObj;
}

export function cosmicSkillLabel(id, fallback, lang = getCosmicLang()) {
  if (lang === 'en' && COSMIC_SKILLS_EN[id]) return COSMIC_SKILLS_EN[id];
  return fallback || id;
}

export function cosmicUpgrade(u, lang = getCosmicLang()) {
  if (lang === 'en' && COSMIC_UPGRADES_EN[u.id]) return {...u, ...COSMIC_UPGRADES_EN[u.id]};
  return u;
}

export function cosmicTalent(t, lang = getCosmicLang()) {
  if (lang === 'en' && COSMIC_TALENTS_EN[t.id]) return {...t, ...COSMIC_TALENTS_EN[t.id]};
  return t;
}

export function cosmicQuest(q, lang = getCosmicLang()) {
  if (!q) return null;
  if (lang === 'en' && COSMIC_QUESTS_EN[q.id]) return {...q, ...COSMIC_QUESTS_EN[q.id]};
  return q;
}

export function cosmicCosmetic(c, lang = getCosmicLang()) {
  if (lang === 'en' && COSMIC_COSMETICS_EN[c.id]) return {...c, ...COSMIC_COSMETICS_EN[c.id]};
  return c;
}

export function cosmicLandmarkName(id, fallback, lang = getCosmicLang()) {
  if (lang === 'en' && COSMIC_LANDMARKS_EN[id]) return COSMIC_LANDMARKS_EN[id];
  return fallback || id;
}

export function cosmicContract(c, lang = getCosmicLang()) {
  if (!c) return null;
  if (lang === 'en' && COSMIC_CONTRACTS_EN[c.id]) return {...c, ...COSMIC_CONTRACTS_EN[c.id]};
  return c;
}

export function cosmicEventName(kind, fallback, lang = getCosmicLang()) {
  if (lang === 'en' && COSMIC_EVENTS_EN[kind]) return COSMIC_EVENTS_EN[kind];
  return fallback || kind;
}

export function cosmicTrackName(id, fallback, lang = getCosmicLang()) {
  if (lang === 'en' && COSMIC_TRACKS_EN[id]) return COSMIC_TRACKS_EN[id];
  return fallback || id;
}

export function translateCosmicSaveMessage(msg, lang = getCosmicLang()) {
  if (!msg || lang !== 'en') return msg;
  const map = {
    'Браузер не разрешил сохранить прогресс.': 'Browser blocked saving progress.',
    'Сохранение повреждено. Начинаем новую орбиту.': 'Save data was corrupted. Starting a fresh orbit.',
    'Сохранение создано в более новой версии Cosmic.': 'Save was created in a newer version of Cosmic.',
    'Локальное хранилище недоступно.': 'Local storage is unavailable.',
  };
  return map[msg] || msg;
}

export const COSMIC_UI = {
  ru: {
    staticHud: {
      levelLabel: 'УРОВЕНЬ ПЛАНЕТЫ',
      xpAria: 'Опыт до следующего уровня',
      dustUnit: 'пыль',
      tokensUnit: 'жетоны',
      flowTitle: 'МУЗЫКАЛЬНЫЙ ПОТОК',
      cameraAria: 'Масштаб камеры',
      zoomOutAria: 'Отдалить камеру',
      zoomInAria: 'Приблизить камеру',
      mapAria: 'Открыть карту зон',
      storyKicker: 'ПЕРВАЯ ИСТОРИЯ',
      menuButton: '<span>✧</span> Планета <kbd>E</kbd>',
      skillsAria: 'Способности',
      boost: 'Разгон',
      pauseAria: 'Пауза',
      joystickAria: 'Сенсорный джойстик',
      upAria: 'Лететь вверх',
      downAria: 'Лететь вниз',
      savedDefault: 'Сохранение на устройстве',
      dialogKicker: 'COSMIC / ТВОЙ МАЛЕНЬКИЙ МИР',
      closeMenuAria: 'Вернуться к полёту',
      tabsAria: 'Меню планеты',
      tabs: {
        flight: 'Настройки',
        quests: 'Квесты',
        upgrades: 'Рост',
        cosmetics: 'Облик',
        map: 'Зоны',
        audio: 'Звук',
        help: 'Помощь',
      },
    },
    menuTitles: {
      flight: 'Настройки',
      quests: 'Квесты',
      upgrades: 'Рост планеты',
      cosmetics: 'Облик планеты',
      map: 'Карта космоса',
      audio: 'Звук и музыка',
      help: 'Помощь',
      default: 'Моя планета',
    },
    stardustLabel: 'звёздная пыль',
    questTokensLabel: 'жетоны квестов',
    mouseLookUnavailableTitle: 'Обзор мышью недоступен',
    mouseLookUnavailableBody: 'Можно удерживать кнопку мыши для обзора. Режим можно повторно включить кнопкой «Мышь».',
    mouseLookEnabledTitle: 'Обзор мышью включён',
    mouseLookEnabledBody: 'Нажми «Продолжить», чтобы играть.',
    webglFailDesc: 'Не удалось включить 3D. Открой сайт в браузере с поддержкой WebGL 2 и включённым аппаратным ускорением.',
    webglFailBtn: '3D недоступно',
    webglFailNote: 'Сохранённый прогресс останется на устройстве.',
    continueJourney: 'Продолжить путешествие',
    savedOnDevice: 'Прогресс сохранён на устройстве',
    saveUnavailable: 'Сохранение недоступно',
    saveBlockedTitle: 'Прогресс сейчас не сохраняется',
    saveBlockedBody: 'Браузер запретил локальное хранилище.',
    welcomeTitle: 'Ты — маленькая планета',
    welcomeBody: 'Собирай светящиеся орбы. Они дают пыль, опыт и рост.',
    pauseKicker: 'КОСМОС ПОДОЖДЁТ',
    pauseTitle: 'На паузе.',
    pauseDesc: 'Твоя планета никуда не исчезнет.',
    resumeBtn: 'Продолжить',
    levelDustNote: (lvl, dust) => `${lvl} уровень · ${dust} звёздной пыли`,
    exitKicker: 'ТВОЯ ПЛАНЕТА ЖДЁТ',
    exitDesc: 'Твоя орбита продолжается.<br>Можно просто вернуться.',
    muteAudio: 'Выключить звук',
    unmuteAudio: 'Включить звук',
    fullscreenUnsupported: 'Полный экран недоступен в этом браузере',
    fullscreenDenied: 'Браузер не разрешил полный экран',
    exitFullscreen: 'Выйти из полного экрана',
    enterFullscreen: 'На весь экран',
    contextLostDesc: 'Браузер приостановил 3D. Попробуй обновить страницу.',
    // Flight / Settings tab
    statPlanet: 'Планета',
    statLevel: (lvl) => `Уровень ${lvl}`,
    statZone: 'Зона',
    statSpeed: 'Скорость',
    statChain: 'Цепочка орбов',
    speedUnit: 'м/с',
    metersUnit: 'м',
    secondsUnit: 'с',
    allStoriesDone: 'Все истории пройдены. Можно просто лететь.',
    btnQuestsRewards: 'Квесты и награды',
    btnMapBeacons: 'Карта и маяки',
    labelHudMode: 'Интерфейс в полёте',
    optHudAuto: 'Авто · по размеру экрана',
    optHudCompact: 'Компактный',
    optHudFull: 'Подробный',
    labelCameraZoom: 'Масштаб камеры',
    labelQuality: 'Качество 3D',
    optQualAuto: 'Авто',
    optQualHigh: 'Чётко',
    optQualLow: 'Экономно',
    mobileFlightNote: 'На телефоне: слева — полёт и высота, справа — способности. Рывок работает одновременно с джойстиком. Все способности доступны сразу. Для обзора веди пальцем по космосу.',
    labelPcCamera: 'Камера на ПК',
    optMouseFree: 'Движением мыши · без удержания',
    optMouseDrag: 'С удержанием кнопки мыши',
    pcCameraNote: 'После закрытия меню кликни по космосу или нажми L. Esc освобождает курсор и ставит игру на паузу.',
    // Quests tab
    questsIntro: 'Небольшие истории на твоём пути. Забирай жетоны и открывай новые облики планеты.',
    expeditionsHeading: 'Экспедиции',
    expeditionsIntro: 'Повторяемые задания без таймера. Выбери одно и получай пыль и жетоны в своём темпе.',
    beforeTalentBonus: 'до бонуса таланта',
    btnClaim: 'Забрать',
    cancelExpeditionAria: 'Отменить экспедицию',
    storiesHeading: (done, total) => `Истории космоса · ${done} / ${total}`,
    questFilterAria: 'Статус квестов',
    questFilters: {active: 'В пути', ready: (n) => `Готово · ${n}`, done: 'Пройдено', all: 'Все'},
    claimAllBtn: (n) => `Забрать все награды · ${n}`,
    tokensWord: 'жетонов',
    claimedTag: 'Получено ✓',
    inProgressTag: 'В процессе',
    trackedTag: 'Отслеживается',
    trackBtn: 'Следить',
    questsEmpty: 'В этом разделе пока пусто. Продолжай путешествие.',
    // Upgrades tab
    upgradesIntro: (lvl, size) => `Уровень ${lvl}. Постоянный размер — ${size} м. Его нельзя потерять при столкновении.`,
    fromLevel: (lvl) => ` · с уровня ${lvl}`,
    levelReq: (lvl) => `Уровень ${lvl}`,
    maxTag: 'Максимум',
    talentsHeading: (pts) => `Таланты · доступно ${pts}`,
    talentsIntro: 'Каждый новый уровень даёт одно очко таланта.',
    onePointBtn: '1 очко',
    // Cosmetics tab
    cosmeticsIntro: (skins, owned) => `${skins} поверхностей планет. ${owned} украшений в коллекции. Кольца, аура, след и спутник сочетаются с любым обликом.`,
    cosmeticFilterAria: 'Тип украшения',
    cosmeticFilters: {skin: 'Планеты', trail: 'След', aura: 'Ауры', ring: 'Кольца', satellite: 'Спутники', owned: 'Мои'},
    stateEquipped: 'На орбите',
    stateOwned: 'В коллекции',
    btnEquipped: 'Надето ✓',
    btnUnequip: 'Снять',
    btnEquip: 'Надеть',
    btnUnlock: (cost) => `Открыть · ◇ ${cost}`,
    // Audio tab
    audioIntro: 'Шесть оригинальных синтезированных мелодий. В режиме «По зонам» музыка меняется вместе с космосом, а во время сбора становится насыщеннее.',
    labelMelody: 'Мелодия',
    optByZones: 'По зонам',
    nowPlaying: (name, bpm) => `Сейчас: ${name} · ${bpm} BPM`,
    labelMusicVol: 'Музыка',
    labelFxVol: 'Эффекты',
    btnStopPreview: 'Остановить',
    btnListen: 'Послушать',
    btnTestFx: 'Звук награды',
    btnMuteAll: 'Выключить весь звук',
    btnEnableSound: 'Включить звук',
    audioSaveNote: 'Громкость и выбранная мелодия запоминаются на этом устройстве.',
    // Map tab
    mapIntro: 'Один бесконечно замкнутый мир. Лети к ориентиру: цвет и музыка изменятся плавно, стен между зонами нет.',
    zoneHere: 'ТЫ ЗДЕСЬ',
    zoneOpen: 'ОТКРЫТО',
    zoneAhead: 'ВПЕРЕДИ',
    btnSetWaypoint: 'Выбрать ориентир ↗',
    atlasHeading: (n) => `Атлас · ${n} / 8 маяков`,
    atlasIntro: 'Подлети к маяку и останься рядом 3 секунды. Исследованные маяки открывают бесплатный перелёт. Мир — 2 160 × 2 160 м, высота 720 м.',
    scannedSuffix: ' · исследован',
    btnWaypoint: 'Ориентир',
    btnFastTravel: 'Перелёт',
    eventsNearbyHeading: 'События рядом',
    btnFlyToEvent: 'Лететь к событию',
    // Help tab
    helpIntro: 'Собирай орбы, расти и следуй за событиями космоса. Пыль нужна для улучшений, а жетоны квестов — для косметики. Смерти и сброса уровней здесь нет.',
    helpItems: [
      ['WASD / стрелки', 'Полёт вперёд, назад и в стороны'],
      ['Мышь / L', 'На ПК — обзор без удержания кнопки. Нажми L или кликни по космосу. Esc освобождает курсор и ставит игру на паузу. В «Настройках» можно выбрать обзор с перетаскиванием.'],
      ['Камера', 'Колесо мыши, кнопки + / − или два пальца на космосе — масштаб.'],
      ['R / F', 'Вверх / вниз'],
      ['Space / Shift', 'Ускорение / короткий рывок'],
      ['Удерживай 1', 'Лазер стреляет по готовности. Подсвеченный прицел показывает цель и её прочность.'],
      ['2 / 3', 'Щит / расширяющаяся волна. Волна разбивает астероиды и притягивает орбы.'],
      ['E / P', 'Меню планеты / пауза'],
      ['На телефоне', 'Слева — джойстик. Веди пальцем по космосу для обзора. Стрелки меняют высоту, кнопки справа включают способности. Удерживай лазер для серии выстрелов.'],
    ],
    helpCombat: 'Красное кольцо странника показывает подготовку атаки. Уходи в сторону, используй рывок или щит. Столкновение может уменьшить временный размер. Уровень, пыль, таланты и награды остаются с тобой. Спутники и облики не участвуют в боях.',
    helpSystems: 'Цепочка орбов повышает награду до ×2,5. Пауза сохраняет ритм, а столкновение или перерыв в сборе обнуляют цепочку. В полярном потоке растут магнит и опыт. Разлом — маршрут из трёх колец; лети к метке. Маяки открывают перелёты, экспедиции дают новые жетоны.',
    helpSaveDefault: 'Игра автоматически сохраняется в этом браузере. На другом устройстве будет отдельный прогресс. В приватном режиме или после очистки данных браузера сохранение может исчезнуть.',
    btnExportSave: 'Скачать прогресс',
    btnImportSave: 'Загрузить прогресс',
    helpTransferNote: 'При смене сайта или устройства перенеси JSON сохранения вручную. Перед импортом скачай текущий прогресс.',
    // Import errors
    errFileTooBig: 'Слишком большой файл',
    errNotCosmicSave: 'Это не сохранение Cosmic',
    confirmImport: 'Заменить текущий прогресс импортированным?',
    errSaveImportBlocked: 'Браузер не разрешил сохранить импорт',
    errNewerVersion: 'Нужна более новая версия Cosmic',
    // Notices & Events
    waypointChosen: 'Ориентир выбран',
    flyToMarker: (name) => `Лети к метке: ${name}`,
    chainTitle: (n) => `Цепочка · ${n}`,
    chainBody: (mul) => `Множитель пыли ×${mul}`,
    relicTitle: 'Реликвия исследована',
    relicBody: '+18 жетонов · +140 пыли',
    pulseCaughtTitle: 'Импульс пойман щитом',
    pulseCaughtBody: '+3 жетона · +45 пыли',
    levelUpTitle: (lvl) => `Уровень ${lvl}`,
    levelUpBody: '+1 очко таланта. Постоянный размер планеты увеличился.',
    pulsarHint: 'Подлети ближе 70 м и включи щит. Пульс каждые 5 секунд.',
    relicHint: 'Подлети к сигналу и держись рядом 5 секунд.',
    phenomenonHint: 'В космосе появилось новое течение. Найди золотую метку.',
    discoveryBody: 'Маяк исследован · +15 жетонов. Открыт перелёт в атласе.',
    riftCompleteTitle: 'Разлом пройден',
    riftCompleteBody: '+15 жетонов · +90 пыли',
    checkpointTitle: (stage) => `Кольцо ${stage} / 3`,
    checkpointBody: 'Лети к следующей метке.',
    travelTitle: 'Перелёт завершён',
    hitTitle: 'Мягкое столкновение',
    hitBody: 'Уровень и накопления сохранены. Щит поможет пройти дальше.',
    warningTitle: 'Странник готовится к рывку',
    warningBody: 'Красная линия показывает путь. Уходи в сторону или включи щит.',
    rewardTitle: (amt) => `+${amt} жетонов`,
    rewardBody: 'Новый облик ждёт во вкладке «Облик».',
    upgradeTitle: 'Улучшение установлено',
    upgradeBody: (name, rank) => `${name}: ранг ${rank}`,
    cosmeticTitle: 'Новый облик на орбите',
    arrivedTitle: 'Ты на месте',
    // Guidance hints
    guidance: [
      null,
      ['Первый квест готов', 'Открой «Планета → Квесты» и забери 25 жетонов.'],
      ['Планета становится больше', 'Третий уровень даёт очко таланта. Забери ещё 25 жетонов за квест.'],
      ['Твоя планета, твой стиль', 'Во вкладке «Облик» выбирай сияние, кольца, спутник или новый цвет планеты.'],
      ['Следуй за явлениями', 'Золотые орбы событий дают больше пыли и опыта.'],
      ['За знакомым горизонтом', 'Выбери новую зону на мини-карте и лети к метке.'],
      ['Камень превращается в свет', 'Лазер или волна разобьют астероид. Его орбы собираются как обычные.'],
      ['Теперь это твоя орбита', 'Исследуй зоны, открывай облики и лети в своём темпе.'],
    ],
    // Live HUD
    freeFlight: 'Свободный полёт',
    claimRewardShort: 'Забрать награду',
    allStoriesCompleteHtml: 'Все истории пройдены <b>✓</b>',
    skillAriaActive: (label, s) => `${label}, действует ещё ${s} секунд`,
    skillAriaCool: (label, s) => `${label}, готово через ${s} секунд`,
    skillAriaReady: (label) => `${label}, готово`,
    flowSilence: 'Тишина',
    flowRadiance: ' · сияние',
    scanBeacon: (name, pct) => `${name} · изучение ${pct}%`,
    scanRelic: (pct) => `Реликвия · изучение ${pct}%`,
    scanPulsar: (sec, shielded) => `Пульс через ${sec} с · ${shielded ? 'щит включён' : 'подлети ближе 70 м и включи щит'}`,
    speedDash: ' · рывок',
    speedBoost: ' · разгон',
    hintTouch: 'Слева — полёт. Веди пальцем по космосу для обзора.',
    hintDesktop: 'WASD — полёт · L — обзор мышью · Esc — пауза · R / F — высота',
    aimEnemy: 'Странник',
    aimAsteroid: 'Астероид',
  },
  en: {
    staticHud: {
      levelLabel: 'PLANET LEVEL',
      xpAria: 'XP to next level',
      dustUnit: 'dust',
      tokensUnit: 'tokens',
      flowTitle: 'MUSIC FLOW',
      cameraAria: 'Camera zoom',
      zoomOutAria: 'Zoom out',
      zoomInAria: 'Zoom in',
      mapAria: 'Open zone map',
      storyKicker: 'ACTIVE STORY',
      menuButton: '<span>✧</span> Planet <kbd>E</kbd>',
      skillsAria: 'Abilities',
      boost: 'Boost',
      pauseAria: 'Pause',
      joystickAria: 'Touch joystick',
      upAria: 'Fly up',
      downAria: 'Fly down',
      savedDefault: 'Saved on this device',
      dialogKicker: 'COSMIC / YOUR LITTLE WORLD',
      closeMenuAria: 'Back to flight',
      tabsAria: 'Planet menu',
      tabs: {
        flight: 'Settings',
        quests: 'Quests',
        upgrades: 'Growth',
        cosmetics: 'Style',
        map: 'Zones',
        audio: 'Audio',
        help: 'Help',
      },
    },
    menuTitles: {
      flight: 'Settings',
      quests: 'Quests',
      upgrades: 'Planet Growth',
      cosmetics: 'Planet Style',
      map: 'Space Map',
      audio: 'Sound & Music',
      help: 'Help',
      default: 'My Planet',
    },
    stardustLabel: 'stardust',
    questTokensLabel: 'quest tokens',
    mouseLookUnavailableTitle: 'Mouse look unavailable',
    mouseLookUnavailableBody: 'You can hold the mouse button to look around, or re-enable it with the Mouse button.',
    mouseLookEnabledTitle: 'Mouse look enabled',
    mouseLookEnabledBody: 'Press “Continue” to fly.',
    webglFailDesc: 'Could not enable 3D. Open this site in a browser with WebGL 2 and hardware acceleration enabled.',
    webglFailBtn: '3D unavailable',
    webglFailNote: 'Your saved progress remains safe on this device.',
    continueJourney: 'Continue journey',
    savedOnDevice: 'Progress saved on this device',
    saveUnavailable: 'Saving unavailable',
    saveBlockedTitle: 'Progress is not saving right now',
    saveBlockedBody: 'Your browser blocked local storage.',
    welcomeTitle: 'You are a tiny planet',
    welcomeBody: 'Gather glowing orbs for stardust, XP, and steady growth.',
    pauseKicker: 'THE COSMOS CAN WAIT',
    pauseTitle: 'Paused.',
    pauseDesc: 'Your planet isn’t going anywhere.',
    resumeBtn: 'Continue',
    levelDustNote: (lvl, dust) => `Level ${lvl} · ${dust} stardust`,
    exitKicker: 'YOUR PLANET AWAITS',
    exitDesc: 'Your orbit keeps turning.<br>Drop back in anytime.',
    muteAudio: 'Mute sound',
    unmuteAudio: 'Enable sound',
    fullscreenUnsupported: 'Fullscreen is not supported in this browser',
    fullscreenDenied: 'Browser declined fullscreen mode',
    exitFullscreen: 'Exit fullscreen',
    enterFullscreen: 'Enter fullscreen',
    contextLostDesc: 'Your browser paused 3D rendering. Try refreshing the page.',
    // Flight / Settings tab
    statPlanet: 'Planet',
    statLevel: (lvl) => `Level ${lvl}`,
    statZone: 'Zone',
    statSpeed: 'Speed',
    statChain: 'Orb chain',
    speedUnit: 'm/s',
    metersUnit: 'm',
    secondsUnit: 's',
    allStoriesDone: 'All stories completed. Free to drift.',
    btnQuestsRewards: 'Quests & rewards',
    btnMapBeacons: 'Map & beacons',
    labelHudMode: 'In-flight HUD',
    optHudAuto: 'Auto · fit screen size',
    optHudCompact: 'Compact',
    optHudFull: 'Detailed',
    labelCameraZoom: 'Camera zoom',
    labelQuality: '3D Quality',
    optQualAuto: 'Auto',
    optQualHigh: 'Sharp',
    optQualLow: 'Eco',
    mobileFlightNote: 'On touchscreens: left side controls flight and altitude, right side triggers abilities. Dash works alongside the joystick. Drag across space to look around.',
    labelPcCamera: 'Desktop camera',
    optMouseFree: 'Free mouse look · no hold',
    optMouseDrag: 'Click & drag to look',
    pcCameraNote: 'After closing the menu, click space or press L. Esc releases the cursor and pauses the game.',
    // Quests tab
    questsIntro: 'Short stories along your orbit. Claim tokens to unlock new looks for your planet.',
    expeditionsHeading: 'Expeditions',
    expeditionsIntro: 'Repeatable tasks with no timer. Pick one and earn stardust and tokens at your own pace.',
    beforeTalentBonus: 'before talent bonus',
    btnClaim: 'Claim',
    cancelExpeditionAria: 'Cancel expedition',
    storiesHeading: (done, total) => `Cosmic Stories · ${done} / ${total}`,
    questFilterAria: 'Quest status',
    questFilters: {active: 'Active', ready: (n) => `Ready · ${n}`, done: 'Done', all: 'All'},
    claimAllBtn: (n) => `Claim all rewards · ${n}`,
    tokensWord: 'tokens',
    claimedTag: 'Claimed ✓',
    inProgressTag: 'In progress',
    trackedTag: 'Tracked',
    trackBtn: 'Track',
    questsEmpty: 'Nothing in this section yet. Keep exploring.',
    // Upgrades tab
    upgradesIntro: (lvl, size) => `Level ${lvl}. Permanent size is ${size} m — it can never be lost on collision.`,
    fromLevel: (lvl) => ` · unlocks at level ${lvl}`,
    levelReq: (lvl) => `Level ${lvl}`,
    maxTag: 'Maxed',
    talentsHeading: (pts) => `Talents · ${pts} available`,
    talentsIntro: 'Every new level grants one talent point.',
    onePointBtn: '1 point',
    // Cosmetics tab
    cosmeticsIntro: (skins, owned) => `${skins} planet surfaces. ${owned} unlocks in your collection. Rings, auras, trails, and moons mix freely with any surface.`,
    cosmeticFilterAria: 'Cosmetic type',
    cosmeticFilters: {skin: 'Planets', trail: 'Trails', aura: 'Auras', ring: 'Rings', satellite: 'Moons', owned: 'Owned'},
    stateEquipped: 'In orbit',
    stateOwned: 'Owned',
    btnEquipped: 'Equipped ✓',
    btnUnequip: 'Remove',
    btnEquip: 'Equip',
    btnUnlock: (cost) => `Unlock · ◇ ${cost}`,
    // Audio tab
    audioIntro: 'Six original synthesized tracks. In “By zone” mode the music shifts with each sector and blooms as you collect orbs.',
    labelMelody: 'Track',
    optByZones: 'By zone',
    nowPlaying: (name, bpm) => `Now playing: ${name} · ${bpm} BPM`,
    labelMusicVol: 'Music',
    labelFxVol: 'Effects',
    btnStopPreview: 'Stop',
    btnListen: 'Preview',
    btnTestFx: 'Test chime',
    btnMuteAll: 'Mute all audio',
    btnEnableSound: 'Enable audio',
    audioSaveNote: 'Volume levels and track selection are saved on this device.',
    // Map tab
    mapIntro: 'One seamless looping world. Fly toward a waypoint — colors and music transition smoothly with no walls between zones.',
    zoneHere: 'YOU ARE HERE',
    zoneOpen: 'VISITED',
    zoneAhead: 'AHEAD',
    btnSetWaypoint: 'Set waypoint ↗',
    atlasHeading: (n) => `Atlas · ${n} / 8 beacons`,
    atlasIntro: 'Fly up to a beacon and stay close for 3 seconds. Scanned beacons unlock free fast travel. World spans 2,160 × 2,160 m, height 720 m.',
    scannedSuffix: ' · scanned',
    btnWaypoint: 'Waypoint',
    btnFastTravel: 'Fast travel',
    eventsNearbyHeading: 'Nearby phenomena',
    btnFlyToEvent: 'Fly to event',
    // Help tab
    helpIntro: 'Gather orbs, grow, and follow cosmic phenomena. Stardust fuels upgrades while quest tokens unlock cosmetics. There is no death or level loss.',
    helpItems: [
      ['WASD / Arrows', 'Fly forward, backward, and strafe'],
      ['Mouse / L', 'Free look without holding a button on desktop. Press L or click space. Esc frees the cursor and pauses. Switch to drag-look anytime in Settings.'],
      ['Camera', 'Scroll wheel, + / − buttons, or two-finger pinch to zoom.'],
      ['R / F', 'Ascend / descend'],
      ['Space / Shift', 'Boost / quick dash'],
      ['Hold 1', 'Laser fires on cooldown. The highlighted reticle shows target lock and hull integrity.'],
      ['2 / 3', 'Shield / expanding wave. Wave shatters asteroids and pulls nearby orbs in.'],
      ['E / P', 'Planet menu / pause'],
      ['On mobile', 'Left thumbstick steers. Drag space to look around. Altitude arrows adjust height; right buttons trigger abilities. Hold Laser for continuous shots.'],
    ],
    helpCombat: 'A wanderer’s red ring signals a lunge. Sidestep, dash, or raise your shield. Impacts only trim temporary growth — your level, stardust, talents, and unlocks always stay with you.',
    helpSystems: 'Orb chains boost stardust up to ×2.5. Pausing preserves your rhythm; impacts or long gaps reset the chain. Polar streams enhance magnet reach and XP. Rifts form 3-ring courses. Beacons unlock fast travel, and expeditions grant extra tokens.',
    helpSaveDefault: 'Progress saves automatically in this browser. Other devices keep separate saves, and private browsing or clearing site data may erase it.',
    btnExportSave: 'Export save',
    btnImportSave: 'Import save',
    helpTransferNote: 'Export your JSON save manually before switching devices or clearing browser storage.',
    // Import errors
    errFileTooBig: 'File is too large',
    errNotCosmicSave: 'This is not a Cosmic save file',
    confirmImport: 'Replace your current progress with the imported save?',
    errSaveImportBlocked: 'Browser blocked saving the imported data',
    errNewerVersion: 'A newer version of Cosmic is required',
    // Notices & Events
    waypointChosen: 'Waypoint set',
    flyToMarker: (name) => `Fly to marker: ${name}`,
    chainTitle: (n) => `Chain · ${n}`,
    chainBody: (mul) => `Stardust multiplier ×${mul}`,
    relicTitle: 'Relic scanned',
    relicBody: '+18 tokens · +140 dust',
    pulseCaughtTitle: 'Pulse absorbed by shield',
    pulseCaughtBody: '+3 tokens · +45 dust',
    levelUpTitle: (lvl) => `Level ${lvl}`,
    levelUpBody: '+1 talent point. Permanent planet size increased.',
    pulsarHint: 'Fly within 70 m and raise your shield. Pulses every 5 seconds.',
    relicHint: 'Approach the signal and hold position for 5 seconds.',
    phenomenonHint: 'A new current appeared in space. Follow the golden marker.',
    discoveryBody: 'Beacon scanned · +15 tokens. Fast travel unlocked in the Atlas.',
    riftCompleteTitle: 'Rift cleared',
    riftCompleteBody: '+15 tokens · +90 dust',
    checkpointTitle: (stage) => `Ring ${stage} / 3`,
    checkpointBody: 'Fly to the next marker.',
    travelTitle: 'Fast travel complete',
    hitTitle: 'Glancing impact',
    hitBody: 'Level and resources are safe. Your shield can absorb the next hit.',
    warningTitle: 'Wanderer preparing to lunge',
    warningBody: 'The red line marks its path. Evade or raise your shield.',
    rewardTitle: (amt) => `+${amt} tokens`,
    rewardBody: 'New looks are waiting in the Style tab.',
    upgradeTitle: 'Upgrade installed',
    upgradeBody: (name, rank) => `${name}: rank ${rank}`,
    cosmeticTitle: 'New look in orbit',
    arrivedTitle: 'Destination reached',
    // Guidance hints
    guidance: [
      null,
      ['First quest ready', 'Open “Planet → Quests” to claim 25 tokens.'],
      ['Your planet is growing', 'Level 3 grants a talent point. Claim another 25 tokens for the quest.'],
      ['Your planet, your style', 'Open the Style tab to pick auras, rings, moons, or a new surface.'],
      ['Follow the phenomena', 'Golden event orbs award extra stardust and XP.'],
      ['Beyond the horizon', 'Pick a new zone on the minimap and fly to the marker.'],
      ['Stone turns to starlight', 'Use your laser or wave to shatter asteroids into collectible orbs.'],
      ['This orbit is yours', 'Explore zones, unlock cosmetics, and drift at your own pace.'],
    ],
    // Live HUD
    freeFlight: 'Free flight',
    claimRewardShort: 'Claim reward',
    allStoriesCompleteHtml: 'All stories completed <b>✓</b>',
    skillAriaActive: (label, s) => `${label}, active for ${s} more seconds`,
    skillAriaCool: (label, s) => `${label}, ready in ${s} seconds`,
    skillAriaReady: (label) => `${label}, ready`,
    flowSilence: 'Stillness',
    flowRadiance: ' · radiance',
    scanBeacon: (name, pct) => `${name} · scanning ${pct}%`,
    scanRelic: (pct) => `Relic · scanning ${pct}%`,
    scanPulsar: (sec, shielded) => `Pulse in ${sec} s · ${shielded ? 'shield active' : 'get within 70 m and raise shield'}`,
    speedDash: ' · dash',
    speedBoost: ' · boost',
    hintTouch: 'Left stick to fly. Drag across space to look around.',
    hintDesktop: 'WASD to fly · L for mouse look · Esc to pause · R / F for altitude',
    aimEnemy: 'Wanderer',
    aimAsteroid: 'Asteroid',
  },
};

export function cosmicT(lang = getCosmicLang()) {
  const safe = normalizeLanguage(lang) || 'ru';
  return COSMIC_UI[safe] || COSMIC_UI.ru;
}

export function applyCosmicStaticDom(lang = getCosmicLang(), doc = typeof document !== 'undefined' ? document : null) {
  if (!doc) return;
  const safe = normalizeLanguage(lang) || 'ru';
  const ui = cosmicT(safe).staticHud;
  const setText = (sel, text) => {
    const el = doc.querySelector(sel);
    if (el && typeof text === 'string') el.textContent = text;
  };
  const setHtml = (sel, html) => {
    const el = doc.querySelector(sel);
    if (el && typeof html === 'string') el.innerHTML = html;
  };
  const setAttr = (sel, attr, val) => {
    const el = doc.querySelector(sel);
    if (el && typeof val === 'string') el.setAttribute(attr, val);
  };

  setText('#c3hud .c3-level small', ui.levelLabel);
  setAttr('#c3xpbar', 'aria-label', ui.xpAria);
  const currSmalls = doc.querySelectorAll('#c3hud .c3-currencies small');
  if (currSmalls[0]) currSmalls[0].textContent = ui.dustUnit;
  if (currSmalls[1]) currSmalls[1].textContent = ui.tokensUnit;

  setText('#c3hud .c3-flow-readout > div > span', ui.flowTitle);
  setAttr('#c3hud .c3-camera', 'aria-label', ui.cameraAria);
  setAttr('#c3zoomOut', 'aria-label', ui.zoomOutAria);
  setAttr('#c3zoomIn', 'aria-label', ui.zoomInAria);
  setAttr('#c3mapButton', 'aria-label', ui.mapAria);
  setText('#c3questHint > small', ui.storyKicker);
  setHtml('#c3menuButton', ui.menuButton);
  setAttr('#c3hud .c3-skills', 'aria-label', ui.skillsAria);
  setText('#c3boost small', ui.boost);
  setAttr('#c3pause', 'aria-label', ui.pauseAria);
  setAttr('#c3joystick', 'aria-label', ui.joystickAria);
  setAttr('#c3hud [data-hold="up"]', 'aria-label', ui.upAria);
  setAttr('#c3hud [data-hold="down"]', 'aria-label', ui.downAria);

  setText('#c3dialog .c3-dialog-head small', ui.dialogKicker);
  setAttr('#c3closeMenu', 'aria-label', ui.closeMenuAria);
  setAttr('#c3dialog .c3-tabs', 'aria-label', ui.tabsAria);
  for (const [tabId, label] of Object.entries(ui.tabs)) {
    setText(`#c3tab-${tabId}`, label);
  }
}
