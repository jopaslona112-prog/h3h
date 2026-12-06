// All browser adaptation balance lives here. The reference gives systems, not numbers.
export const SAVE_VERSION = 3;
export const WORLD = {half: 1080, height: 360, orbCount: 380, asteroidCount: 48, enemyCount: 9, maxOrbs: 1100, baseSpeed: 24, maxGrowth: 3.2, collectRadius: 1.8, eventInterval: 68};
export const FLIGHT = {acceleration: 5, braking: 8, dashRecovery: 11, captureTime: 2.4, magnetPull: 4.2};
export const ENEMIES = {noticeRange: 62, windup: 1.35, lungeTime: .85, lungeSpeed: 23, recovery: 3.2};
export const SKILLS = Object.freeze({
  dash: {label: 'Рывок', key: 'Shift', cooldown: 5, duration: .45, speed: 3.8},
  laser: {label: 'Лазер', key: '1', cooldown: .7, range: 110, damage: 2, assist: 2.2, beamDuration: .24},
  shield: {label: 'Щит', key: '2', cooldown: 13, duration: 4.5},
  wave: {label: 'Волна', key: '3', cooldown: 18, range: 27, damage: 4, duration: 1.05},
  boost: {label: 'Ускорение', key: 'Space', speed: 1.75}
});
export const ZONES = [
  {id: 0, name: 'Лазурная колыбель', short: 'Колыбель', color: '#74ead9', fog: '#081326', nebula: '#254c77', note: 48, mood: 'Тихие течения и первые орбы', center: {x: -170, y: 0, z: 170}},
  {id: 1, name: 'Янтарный разлом', short: 'Разлом', color: '#ffc18a', fog: '#1e101a', nebula: '#773745', note: 45, mood: 'Астероиды и космические странники', center: {x: 170, y: 0, z: 170}},
  {id: 2, name: 'Фиолетовый прилив', short: 'Прилив', color: '#b6a0ff', fog: '#100e2c', nebula: '#563c91', note: 53, mood: 'Спирали и музыкальные всплески', center: {x: 170, y: 0, z: -170}},
  {id: 3, name: 'Розовая тишина', short: 'Тишина', color: '#f8a4ce', fog: '#230c25', nebula: '#7d3a71', note: 50, mood: 'Сердце из звёзд и спокойные орбиты', center: {x: -170, y: 0, z: -170}}
];
export const UPGRADES = [
  {id: 'speed', name: 'Скорость', detail: '+12% к скорости полёта', baseCost: 70, max: 10},
  {id: 'magnet', name: 'Магнит', detail: '+2 м к притяжению орбов', baseCost: 60, max: 10},
  {id: 'reactor', name: 'Реактор', detail: '−5% к перезарядке способностей за ранг', baseCost: 130, max: 8},
  {id: 'laser', name: 'Фокус лазера', detail: '+0,5 урона лазера за ранг', baseCost: 150, max: 8},
  {id: 'shield', name: 'Оболочка', detail: '+0,6 с к длительности щита за ранг', baseCost: 120, max: 8},
  {id: 'efficiency', name: 'Сбор', detail: '+25% звёздной пыли за орб', baseCost: 90, max: 10},
  {"id": "dashDrive", "name": "Импульсный привод", "detail": "+0,035 с рывка и −4% его перезарядки за ранг", "baseCost": 180, "max": 6, "level": 5},
  {"id": "pulse", "name": "Резонатор волны", "detail": "+3 м радиуса и +0,5 урона волны за ранг", "baseCost": 210, "max": 6, "level": 8},
  {"id": "scanner", "name": "Глубокий сканер", "detail": "+3 м радиуса и −0,2 с исследования маяков и реликвий", "baseCost": 160, "max": 6, "level": 3},
  {"id": "cruise", "name": "Крейсерский двигатель", "detail": "+7% к ускоренному полёту за ранг", "baseCost": 240, "max": 6, "level": 10}
];
export const QUESTS = [
  {id: 'first_light', title: 'Первый свет', description: 'Собери 20 орбов', stat: 'orbs', target: 20, reward: 25},
  {id: 'grow', title: 'Маленькая планета', description: 'Достигни 3 уровня', stat: 'level', target: 3, reward: 25},
  {id: 'current', title: 'Звёздное течение', description: 'Собери 100 орбов', stat: 'orbs', target: 100, reward: 35},
  {id: 'explorer', title: 'За горизонт', description: 'Посети 2 зоны', stat: 'zones', target: 2, reward: 30},
  {id: 'event', title: 'Редкое явление', description: 'Собери 15 орбов событий', stat: 'eventOrbs', target: 15, reward: 35},
  {id: 'asteroids', title: 'Камень и свет', description: 'Разбей 3 астероида', stat: 'asteroids', target: 3, reward: 30},
  {id: 'universe', title: 'Четыре настроения', description: 'Посети все 4 зоны', stat: 'zones', target: 4, reward: 50},
  {id: 'wanderer', title: 'Мирный странник', description: 'Проведи в космосе 7 минут', stat: 'time', target: 420, reward: 40},
  {id: 'light_500', title: 'Звёздный сад', description: 'Собери 500 орбов', stat: 'orbs', target: 500, reward: 65},
  {id: 'level_10', title: 'Своё притяжение', description: 'Достигни 10 уровня', stat: 'level', target: 10, reward: 70},
  {id: 'echo_one', title: 'Первое эхо', description: 'Исследуй один маяк', stat: 'landmarks', target: 1, reward: 35},
  {id: 'echo_four', title: 'Память космоса', description: 'Исследуй четыре маяка', stat: 'landmarks', target: 4, reward: 65},
  {id: 'echo_all', title: 'Атлас орбиты', description: 'Исследуй все восемь маяков', stat: 'landmarks', target: 8, reward: 110},
  {id: 'distance_5k', title: 'Дальний свет', description: 'Пролети 5 000 метров', stat: 'distance', target: 5000, reward: 50},
  {id: 'distance_20k', title: 'Глубокий космос', description: 'Пролети 20 000 метров', stat: 'distance', target: 20000, reward: 85},
  {id: 'resonance_30', title: 'Поймать ритм', description: 'Собери цепочку из 30 орбов', stat: 'bestChain', target: 30, reward: 55},
  {id: 'resonance_80', title: 'Созвучие', description: 'Собери цепочку из 80 орбов', stat: 'bestChain', target: 80, reward: 100},
  {id: 'event_150', title: 'Ловец явлений', description: 'Собери 150 орбов событий', stat: 'eventOrbs', target: 150, reward: 70},
  {id: 'rift', title: 'Сквозь разлом', description: 'Пройди маршрут одного разлома', stat: 'rifts', target: 1, reward: 60},
  {id: 'rift_5', title: 'Навигатор', description: 'Пройди пять разломов', stat: 'rifts', target: 5, reward: 100},
  {id: 'contracts_3', title: 'Звёздная работа', description: 'Выполни три экспедиции', stat: 'contracts', target: 3, reward: 65},
  {id: 'rocks_30', title: 'Свет в камне', description: 'Разбей 30 астероидов', stat: 'asteroids', target: 30, reward: 75},
  {id: 'wanderers_10', title: 'Тихий сектор', description: 'Победи 10 странников', stat: 'enemies', target: 10, reward: 65},
  {id: 'level_25', title: 'Маленькая вселенная', description: 'Достигни 25 уровня', stat: 'level', target: 25, reward: 130},
  {"id": "dash_10", "title": "Второе дыхание", "description": "Сделай 10 рывков", "stat": "dashes", "target": 10, "reward": 40},
  {"id": "dash_100", "title": "На грани света", "description": "Сделай 100 рывков", "stat": "dashes", "target": 100, "reward": 100},
  {"id": "shield_10", "title": "Под защитой", "description": "Включи щит 10 раз", "stat": "shields", "target": 10, "reward": 40},
  {"id": "wave_20", "title": "Круги на воде", "description": "Выпусти 20 волн", "stat": "waves", "target": 20, "reward": 60},
  {"id": "boost_5k", "title": "Попутный ветер", "description": "Пролети 5 000 м с ускорением", "stat": "boostDistance", "target": 5000, "reward": 80},
  {"id": "relic_1", "title": "Забытый сигнал", "description": "Исследуй одну реликвию", "stat": "relics", "target": 1, "reward": 55},
  {"id": "relic_5", "title": "Архивариус", "description": "Исследуй пять реликвий", "stat": "relics", "target": 5, "reward": 100},
  {"id": "pulses_3", "title": "Слушая пульсар", "description": "Поймай щитом 3 импульса пульсара", "stat": "pulses", "target": 3, "reward": 60},
  {"id": "pulses_20", "title": "Сердцебиение звезды", "description": "Поймай щитом 20 импульсов", "stat": "pulses", "target": 20, "reward": 110},
  {"id": "orbs_2000", "title": "Море огней", "description": "Собери 2 000 орбов", "stat": "orbs", "target": 2000, "reward": 150},
  {"id": "orbs_10000", "title": "Созвездия внутри", "description": "Собери 10 000 орбов", "stat": "orbs", "target": 10000, "reward": 250},
  {"id": "level_40", "title": "Своя гравитация", "description": "Достигни 40 уровня", "stat": "level", "target": 40, "reward": 200},
  {"id": "contracts_15", "title": "Доверие космоса", "description": "Выполни 15 экспедиций", "stat": "contracts", "target": 15, "reward": 150},
  {"id": "distance_100k", "title": "По ту сторону", "description": "Пролети 100 000 метров", "stat": "distance", "target": 100000, "reward": 200},
  {"id": "chain_150", "title": "Идеальная мелодия", "description": "Собери цепочку из 150 орбов", "stat": "bestChain", "target": 150, "reward": 160},
  {"id": "enemies_50", "title": "Хранитель орбиты", "description": "Победи 50 странников", "stat": "enemies", "target": 50, "reward": 120}
];
export const COSMETICS = [
  {id: 'ocean', slot: 'skin', name: 'Океан', cost: 0, color: '#60cfd1', description: 'Твоя первая планета'},
  {id: 'violet', slot: 'skin', name: 'Аметист', cost: 35, color: '#bba0ff', description: 'Светящаяся сиреневая поверхность'},
  {id: 'solar', slot: 'skin', name: 'Солнечный', cost: 45, color: '#ffc777', description: 'Тёплая планета с золотыми облаками'},
  {id: 'stardust', slot: 'trail', name: 'Звёздный след', cost: 20, color: '#a3e7ff', description: 'Искры за твоей планетой'},
  {id: 'aurora', slot: 'aura', name: 'Северное сияние', cost: 25, color: '#89ffcc', description: 'Мягкое сияние вокруг планеты'},
  {id: 'saturn', slot: 'ring', name: 'Кольца Сатурна', cost: 30, color: '#eccba0', description: 'Два светящихся кольца'},
  {id: 'moon', slot: 'satellite', name: 'Маленькая луна', cost: 30, color: '#ced1ef', description: 'Спутник на собственной орбите'},
  {id: 'magma', slot: 'skin', name: 'Магма', cost: 65, color: '#ff8053', description: 'Раскалённые трещины в тёмной коре', pattern: 1},
  {id: 'glacier', slot: 'skin', name: 'Ледяной мир', cost: 55, color: '#9be7ff', description: 'Грани льда и морозные прожилки', pattern: 2},
  {id: 'jupiter', slot: 'skin', name: 'Газовый гигант', cost: 75, color: '#deb580', description: 'Облачные пояса и мягкие штормы', pattern: 3},
  {id: 'luna', slot: 'skin', name: 'Лунный камень', cost: 50, color: '#b2bdce', description: 'Кратеры на серебристой поверхности', pattern: 4},
  {id: 'obsidian', slot: 'skin', name: 'Обсидиан', cost: 90, color: '#7163bb', description: 'Тёмная кора с тонкими аметистовыми жилами', pattern: 5},
  {id: 'aurora_planet', slot: 'skin', name: 'Полярная ночь', cost: 85, color: '#65ebbd', description: 'Движущиеся ленты полярного сияния', pattern: 6},
  {id: 'dune', slot: 'skin', name: 'Дюна', cost: 60, color: '#d4926c', description: 'Терракотовые волны песчаного мира', pattern: 7},
  {id: 'pearl', slot: 'skin', name: 'Жемчужина', cost: 100, color: '#efd9f2', description: 'Мягкая перламутровая интерференция', pattern: 8},
  {id: 'nebula', slot: 'skin', name: 'Туманность', cost: 120, color: '#9d82ee', description: 'Облака звёздного вещества под оболочкой', pattern: 9},
  {id: 'h3h_core', slot: 'skin', name: 'Ядро H3H', cost: 140, color: '#ce718b', description: 'Тёмная планета с глубокими красными разломами', pattern: 10},
  {id: 'ember', slot: 'trail', name: 'След кометы', cost: 35, color: '#ffad75', description: 'Тёплые искры за планетой'},
  {id: 'violet_trail', slot: 'trail', name: 'Пыль туманности', cost: 45, color: '#b597ff', description: 'Фиолетовый след'},
  {id: 'rose_aura', slot: 'aura', name: 'Розовый рассвет', cost: 35, color: '#f9a2cb', description: 'Спокойный розовый ореол'},
  {id: 'halo', slot: 'ring', name: 'Ледяные кольца', cost: 45, color: '#a0e3ff', description: 'Холодный свет колец'},
  {id: 'ruby_moon', slot: 'satellite', name: 'Рубиновый спутник', cost: 50, color: '#da6b92', description: 'Красный спутник на личной орбите'},
  {"id": "eclipse", "slot": "skin", "name": "Затмение", "color": "#a99ed4", "description": "Чёрная поверхность и лиловые дуги", "cost": 150, "pattern": 11},
  {"id": "verdant", "slot": "skin", "name": "Живой мир", "color": "#79bca6", "description": "Изумрудные материки и облака", "cost": 90, "pattern": 12},
  {"id": "storm", "slot": "skin", "name": "Ионный шторм", "color": "#86a8e5", "description": "Бегущие электрические прожилки", "cost": 145, "pattern": 13},
  {"id": "honey", "slot": "skin", "name": "Янтарное стекло", "color": "#dab576", "description": "Прозрачные слои золотого света", "cost": 125, "pattern": 14},
  {"id": "marble", "slot": "skin", "name": "Мрамор", "color": "#dcd5ce", "description": "Светлая кора и графитовые разводы", "cost": 100, "pattern": 15},
  {"id": "circuit", "slot": "skin", "name": "Синтез", "color": "#82cac8", "description": "Сеть светящихся меридианов", "cost": 170, "pattern": 16},
  {"id": "roseworld", "slot": "skin", "name": "Сакура", "color": "#d7a2b6", "description": "Пыльные розовые облака", "cost": 110, "pattern": 17},
  {"id": "singularity", "slot": "skin", "name": "Сингулярность", "color": "#9c83cc", "description": "Вращающиеся спирали в глубине", "cost": 220, "pattern": 18},
  {"id": "silver_trail", "slot": "trail", "name": "Серебряная нить", "cost": 60, "color": "#d4deed", "description": "Холодный мерцающий след"},
  {"id": "dusk_aura", "slot": "aura", "name": "Сумерки", "cost": 65, "color": "#9c88d4", "description": "Лиловый ореол"},
  {"id": "copper_ring", "slot": "ring", "name": "Медная орбита", "cost": 70, "color": "#cf9d7b", "description": "Тёплые медные кольца"},
  {"id": "ice_moon", "slot": "satellite", "name": "Ледяной спутник", "cost": 75, "color": "#9fcad9", "description": "Голубая луна"}
];
export const xpForLevel = level => Math.round(40 + (level - 1) * 22 + (level - 1) ** 1.4 * 3);
export const upgradeCost = (id, rank) => Math.round(UPGRADES.find(u => u.id === id).baseCost * 1.7 ** rank);

export const CAMERA = {min: .55, max: 3.2, default: 1};
export const TALENTS = [
  {id: 'growth', name: 'Ядро планеты', detail: 'Больше постоянного роста за уровень', max: 8},
  {id: 'flow', name: 'Музыкальный поток', detail: '+8% опыта за ранг', max: 8},
  {id: 'resonance', name: 'Память ритма', detail: '+0,5 с до разрыва цепочки', max: 8},
  {id: 'explorer', name: 'Исследователь', detail: '+10% пыли от маяков и экспедиций', max: 8}
];
export const LANDMARKS = [
  {id: 'home', name: 'Маяк первого света', zone: 0, position: {x: -135, y: 0, z: 60}},
  {id: 'garden', name: 'Сад созвездий', zone: 0, position: {x: -760, y: 95, z: 650}},
  {id: 'forge', name: 'Янтарная кузница', zone: 1, position: {x: 510, y: -45, z: 480}},
  {id: 'shards', name: 'Архив осколков', zone: 1, position: {x: 900, y: 120, z: 180}},
  {id: 'echo', name: 'Эхо туманности', zone: 2, position: {x: 470, y: 40, z: -470}},
  {id: 'helix', name: 'Двойная спираль', zone: 2, position: {x: 850, y: -120, z: -870}},
  {id: 'heart', name: 'Сердце тишины', zone: 3, position: {x: -490, y: 0, z: -500}},
  {id: 'edge', name: 'Дальний огонь', zone: 3, position: {x: -950, y: 165, z: -930}}
];
export const CONTRACTS = [
  {id: 'gather', name: 'Сбор света', description: 'Собери орбы', stat: 'orbs', target: 80},
  {id: 'salvage', name: 'Звёздный старатель', description: 'Разбей астероиды', stat: 'asteroids', target: 5},
  {id: 'event', name: 'По следам кометы', description: 'Собери орбы событий', stat: 'eventOrbs', target: 35},
  {id: 'journey', name: 'Дальний перелёт', description: 'Пролети метров', stat: 'distance', target: 1800},
  {"id": "patrol", "name": "Тихая орбита", "description": "Победи странников", "stat": "enemies", "target": 4},
  {"id": "signals", "name": "Поиск сигналов", "description": "Исследуй реликвии", "stat": "relics", "target": 2},
  {"id": "jump", "name": "Проверка привода", "description": "Сделай рывки", "stat": "dashes", "target": 25}
];
export const EVENT_NAMES = {comet: 'Комета', orbit: 'Орбитальная спираль', shadow: 'Космическая тень', dna: 'Звёздная ДНК', aurora: 'Полярный поток', meteor: 'Метеоритный сад', bloom: 'Звёздное цветение', rift: 'Пространственный разлом', pulsar: 'Поющий пульсар', relic: 'Забытый сигнал'};
