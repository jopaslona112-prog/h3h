import fs from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  filterProjectItems,
  buildStarParticles,
  buildCosmicDustSpecs,
  createStarFlareSpec,
  worldIndexForShortcut,
  pickActiveSectionId,
} from '../public/enhance.mjs';
import {worlds} from '../public/universe/worlds.mjs';
import {
  stepWorldId,
  resolveKeyboardWorld,
  computeOrbitalPosition,
  buildOrbitRingPoints,
} from '../public/universe/navigation.mjs';

test('filterProjectItems returns all items for "all" and filters by category', () => {
  const projects = [
    {id: 1, category: 'tools'},
    {id: 2, category: 'tools'},
    {id: 3, category: 'tools'},
    {id: 4, category: 'games'},
  ];

  const all = filterProjectItems(projects, 'all');
  assert.equal(all.filter(p => p.visible).length, 4);

  const tools = filterProjectItems(projects, 'tools');
  assert.equal(tools.filter(p => p.visible).length, 3);
  assert.equal(tools[3].visible, false);

  const games = filterProjectItems(projects, 'games');
  assert.equal(games.filter(p => p.visible).length, 1);
  assert.equal(games[3].visible, true);
});

test('buildStarParticles strips whitespace, enforces limit, and generates bounded deterministic particles', () => {
  const particles = buildStarParticles('Привет, космос!', {limit: 10, seed: 3});
  assert.equal(particles.length, 10);
  assert.ok(particles.every(p => p.char.trim().length === 1));
  assert.ok(particles.every(p => p.radius >= 24 && p.radius <= 120));
  assert.ok(particles.every(p => p.speed >= 38 && p.speed <= 126));
  assert.deepEqual(particles, buildStarParticles('Привет, космос!', {limit: 10, seed: 3}));
});

test('worldIndexForShortcut validates single digits within world bounds', () => {
  assert.equal(worldIndexForShortcut('0', 7), 0);
  assert.equal(worldIndexForShortcut('6', 7), 6);
  assert.equal(worldIndexForShortcut('7', 7), -1);
  assert.equal(worldIndexForShortcut('a', 7), -1);
});

test('pickActiveSectionId resolves active section by document Y even when nav links are out of order', () => {
  // Mirrors real page order where #cosmic sits above #projects in DOM,
  // even though #cosmic appears after #projects/#now/#cats in header nav.
  const navOrder = [
    {id: 'universe', top: 80},
    {id: 'projects', top: 2600},
    {id: 'now', top: 3400},
    {id: 'cats', top: 4100},
    {id: 'cosmic', top: 1100},
    {id: 'letter', top: 4900},
  ];

  assert.equal(pickActiveSectionId(navOrder, 200), 'universe');
  assert.equal(pickActiveSectionId(navOrder, 1300), 'cosmic');
  assert.equal(pickActiveSectionId(navOrder, 2750), 'projects');
  assert.equal(pickActiveSectionId(navOrder, 3600), 'now');
  assert.equal(pickActiveSectionId(navOrder, 5100), 'letter');
  assert.equal(pickActiveSectionId([{id: 'hidden', top: 100, hidden: true}], 200), null);
});

test('stepWorldId and resolveKeyboardWorld handle cyclic arrows, Home/End, and digit shortcuts', () => {
  assert.equal(stepWorldId(worlds, 'home', 1), 'cosmic');
  assert.equal(stepWorldId(worlds, 'home', -1), 'nomera');
  assert.equal(stepWorldId(worlds, 'nomera', 1), 'home');

  assert.equal(resolveKeyboardWorld(worlds, 'home', '0'), 'home');
  assert.equal(resolveKeyboardWorld(worlds, 'home', '6'), 'nomera');
  assert.equal(resolveKeyboardWorld(worlds, 'home', '9'), null);
  assert.equal(resolveKeyboardWorld(worlds, 'home', 'ArrowRight'), null);

  assert.equal(resolveKeyboardWorld(worlds, 'home', 'ArrowRight', {allowArrows: true}), 'cosmic');
  assert.equal(resolveKeyboardWorld(worlds, 'home', 'ArrowLeft', {allowArrows: true}), 'nomera');
  assert.equal(resolveKeyboardWorld(worlds, 'cosmic', 'Home', {allowArrows: true}), 'home');
  assert.equal(resolveKeyboardWorld(worlds, 'cosmic', 'End', {allowArrows: true}), 'nomera');
});

test('computeOrbitalPosition and buildOrbitRingPoints keep every planet on its concentric orbital shell', () => {
  const ring = buildOrbitRingPoints(4.75, 32, 64);
  assert.equal(ring.length, 65);
  assert.deepEqual(ring[0], ring[ring.length - 1]);
  for (const [x, y, z] of ring) {
    assert.ok(Math.abs(Math.hypot(x, y, z) - 4.75) < 0.01);
  }

  for (const world of worlds) {
    if (world.orbit === 0) {
      assert.deepEqual(world.pos, [0, 0, 0]);
      assert.deepEqual(world.mobile, [0, 0, 0]);
      continue;
    }
    const desktopRadius = Math.hypot(...world.pos);
    const mobileRadius = Math.hypot(...world.mobile);
    assert.ok(Math.abs(desktopRadius - world.orbit) < 0.01, `${world.id} desktop orbit mismatch`);
    assert.ok(Math.abs(mobileRadius - world.mobileOrbit) < 0.01, `${world.id} mobile orbit mismatch`);
  }
});

test('buildCosmicDustSpecs produces bounded, varied, deterministic stardust motes', () => {
  const motes = buildCosmicDustSpecs(36, 7);
  assert.equal(motes.length, 36);
  assert.deepEqual(motes, buildCosmicDustSpecs(36, 7));

  const uniqueIntensities = new Set(motes.map(m => m.maxOpacity));
  assert.ok(uniqueIntensities.size > 10);

  for (const mote of motes) {
    assert.ok(mote.x >= 2 && mote.x <= 98);
    assert.ok(mote.y >= 2 && mote.y <= 98);
    assert.ok(mote.size >= 1.3 && mote.size <= 3.6);
    assert.ok(mote.maxOpacity > mote.minOpacity);
    assert.ok(mote.driftSec >= 18 && mote.twinkleSec >= 3.4);
  }
});

test('createStarFlareSpec generates bounded random star flare specs', () => {
  const low = createStarFlareSpec(() => 0);
  assert.equal(low.x, 6);
  assert.equal(low.y, 5);
  assert.equal(low.size, 16);
  assert.equal(low.durationMs, 1350);
  assert.equal(low.opacity, 0.55);
  assert.equal(low.nextDelayMs, 950);

  const high = createStarFlareSpec(() => 0.9999);
  assert.ok(high.x <= 94 && high.y <= 92);
  assert.ok(high.size <= 34);
  assert.ok(high.durationMs <= 2550);
  assert.ok(high.opacity <= 0.92);
  assert.ok(high.nextDelayMs <= 2900);
  assert.ok(high.color.startsWith('#'));
});

test('index.html and enhance.css define GPU-composited animated cosmic sky, stardust, and flare layers with motion safeguards', () => {
  const html = fs.readFileSync(new URL('../public/index.html', import.meta.url), 'utf8');
  const css = fs.readFileSync(new URL('../public/enhance.css', import.meta.url), 'utf8');

  assert.match(html, /class="cosmic-sky"\s+aria-hidden="true"/);
  assert.match(html, /cosmic-nebula--a/);
  assert.match(html, /cosmic-stars--near/);
  assert.match(html, /class="cosmic-dust"\s+id="cosmicDust"/);
  assert.match(html, /class="cosmic-flares"\s+id="cosmicFlares"/);
  assert.match(css, /@keyframes cosmicNebulaDriftA[\s\S]*translate3d\(/);
  assert.match(css, /@keyframes cosmicStarsFar[\s\S]*translate3d\(-360px,\s*-360px,\s*0\)/);
  assert.match(css, /@keyframes cosmicStarPulseFar[\s\S]*opacity:/);
  assert.match(css, /@keyframes cosmicStarPulseMid[\s\S]*opacity:/);
  assert.match(css, /@keyframes cosmicStarPulseNear[\s\S]*opacity:/);
  assert.match(css, /@keyframes cosmicDustDrift[\s\S]*translate3d\(/);
  assert.match(css, /@keyframes cosmicDustTwinkle[\s\S]*opacity:\s*var\(--max-o/);
  assert.match(css, /@keyframes cosmicFlarePulse[\s\S]*scale\(1\.06\)/);
  assert.match(css, /body\.calm\s+\.cosmic-dust-mote/);
  assert.match(css, /body\.calm\s+\.cosmic-flares/);
});

test('star-cursor helpers enforce activation rules, 32x32 hardware SVG cursor encoding, and zero-lag spark trajectories', async () => {
  const {
    shouldEnableStarCursor,
    buildStarCursorSvg,
    toCursorCssValue,
    createSparkTrajectory,
    createClickBurstTrajectories,
  } = await import('../public/star-cursor.mjs');

  assert.equal(shouldEnableStarCursor({finePointer: true, calm: false, pointerLocked: false}), true);
  assert.equal(shouldEnableStarCursor({finePointer: false, calm: false, pointerLocked: false}), false);
  assert.equal(shouldEnableStarCursor({finePointer: true, calm: true, pointerLocked: false}), false);
  assert.equal(shouldEnableStarCursor({finePointer: true, calm: false, pointerLocked: true}), false);

  const defaultSvg = buildStarCursorSvg('default');
  const interactiveSvg = buildStarCursorSvg('interactive');
  const grabSvg = buildStarCursorSvg('grab');
  assert.match(defaultSvg, /width="32" height="32"/);
  assert.match(interactiveSvg, /stroke="#e8c68e"/);
  assert.match(grabSvg, /stroke="#7ab8f5"/);

  const cssCursor = toCursorCssValue(defaultSvg, 'auto');
  assert.match(cssCursor, /^url\("data:image\/svg\+xml,/);
  assert.ok(!cssCursor.includes('#'), 'SVG data URI must encode # characters');
  assert.match(cssCursor, /\) 16 16, auto$/);

  const spark = createSparkTrajectory(120, 80, 100, -40, () => 0.5);
  assert.equal(spark.x, 120);
  assert.equal(spark.y, 80);
  assert.ok(spark.size >= 3.5 && spark.size <= 8.0);
  assert.ok(spark.durationMs >= 340 && spark.durationMs <= 560);
  assert.ok(spark.color.startsWith('#'));

  const burst = createClickBurstTrajectories(300, 200, 7, () => 0.4);
  assert.equal(burst.length, 7);
  assert.ok(burst.every(p => p.x === 300 && p.y === 200 && Math.hypot(p.dx, p.dy) >= 18));

  const css = fs.readFileSync(new URL('../public/enhance.css', import.meta.url), 'utf8');
  assert.match(css, /cursor:\s*var\(--star-cursor-default/);
  assert.match(css, /cursor:\s*var\(--star-cursor-interactive/);
  assert.match(css, /\.star-cursor-layer/);
  assert.match(css, /\.star-cursor-aura/);
  assert.match(css, /\.star-cursor-spark/);
  assert.doesNotMatch(css, /mix-blend-mode:\s*screen/);
  assert.match(css, /body\.calm\s+\.star-cursor-layer/);
});

test('computeStaggerDelays and planViewportCardBatch produce bounded monotonic card delays and CSS defines compositor-only staggered reveal', async () => {
  const {computeStaggerDelays, planViewportCardBatch} = await import('../public/enhance.mjs');

  assert.deepEqual(computeStaggerDelays(4, {baseDelayMs: 40, stepMs: 90, maxDelayMs: 420}), [40, 130, 220, 310]);
  assert.deepEqual(computeStaggerDelays(3, {baseDelayMs: 60, stepMs: 110, maxDelayMs: 440}), [60, 170, 280]);
  assert.deepEqual(computeStaggerDelays(6, {baseDelayMs: 50, stepMs: 120, maxDelayMs: 350}), [50, 170, 290, 350, 350, 350]);
  assert.deepEqual(computeStaggerDelays(0), []);
  assert.deepEqual(computeStaggerDelays(-3), []);

  assert.deepEqual(
    planViewportCardBatch([3, 1, 2, 1, -1, 'bad'], {baseDelayMs: 20, stepMs: 95, maxDelayMs: 380}),
    [
      {index: 1, delayMs: 20},
      {index: 2, delayMs: 115},
      {index: 3, delayMs: 210},
    ],
  );
  assert.deepEqual(planViewportCardBatch([2], {baseDelayMs: 20, stepMs: 95}), [{index: 2, delayMs: 20}]);
  assert.deepEqual(planViewportCardBatch([]), []);

  const css = fs.readFileSync(new URL('../public/enhance.css', import.meta.url), 'utf8');
  assert.match(css, /html\.has-reveal\s+\[data-reveal-card\]/);
  assert.match(css, /html\.has-reveal\s+\[data-project-card\]/);
  assert.match(css, /@keyframes cardStaggerIn[\s\S]*translate3d\(0,\s*24px,\s*0\)/);
  assert.match(css, /@keyframes projectCardIn[\s\S]*translate3d\(0,\s*28px,\s*0\)\s*scale\(0\.985\)/);
  assert.match(css, /animation:\s*cardStaggerIn[\s\S]*var\(--stagger-delay/);
  assert.match(css, /animation:\s*projectCardIn[\s\S]*var\(--stagger-delay/);
  assert.match(css, /body\.calm\s+\[data-reveal-card\]/);
});

test('i18n detects system language cleanly, honors overrides, and covers all worlds and UI strings in RU and EN', async () => {
  const {
    normalizeLanguage,
    detectSystemLanguage,
    getWorldCopy,
    STRINGS,
    t,
  } = await import('../public/i18n.mjs');

  assert.equal(normalizeLanguage('ru-RU'), 'ru');
  assert.equal(normalizeLanguage('en-US'), 'en');
  assert.equal(normalizeLanguage('EN_gb'), 'en');
  assert.equal(normalizeLanguage('de-DE'), null);
  assert.equal(normalizeLanguage(''), null);

  assert.equal(detectSystemLanguage({navigatorLanguages: ['ru-RU', 'en-US']}), 'ru');
  assert.equal(detectSystemLanguage({navigatorLanguages: ['en-US', 'ru-RU']}), 'en');
  assert.equal(detectSystemLanguage({navigatorLanguages: ['de-DE', 'ru-RU']}), 'ru');
  assert.equal(detectSystemLanguage({navigatorLanguages: ['de-DE', 'fr-FR']}), 'en');
  assert.equal(detectSystemLanguage({navigatorLanguage: 'ja-JP'}), 'en');
  assert.equal(detectSystemLanguage({}), 'ru');

  assert.equal(
    detectSystemLanguage({savedLang: 'en', navigatorLanguages: ['ru-RU']}),
    'en',
    'saved preference overrides system locale',
  );
  assert.equal(
    detectSystemLanguage({queryLang: 'ru', savedLang: 'en', navigatorLanguages: ['en-US']}),
    'ru',
    'query parameter overrides saved preference',
  );

  for (const world of worlds) {
    for (const lang of ['ru', 'en']) {
      const copy = getWorldCopy(world.id, lang);
      assert.ok(copy, `missing world copy for ${world.id} (${lang})`);
      assert.ok(copy.name && copy.label && copy.tag && copy.type && copy.desc && copy.cta);
    }
  }

  assert.deepEqual(
    Object.keys(STRINGS.en).sort(),
    Object.keys(STRINGS.ru).sort(),
    'RU and EN string dictionaries must have identical keys',
  );
  assert.equal(t('universeProgress', 'ru', {seen: '02', total: '07'}), 'Исследовано 02 / 07');
  assert.equal(t('universeProgress', 'en', {seen: '02', total: '07'}), 'Explored 02 / 07');
});

test('index.html wires i18n switcher and updated МИКРО and Паучий уголок preview images that exist on disk', () => {
  const html = fs.readFileSync(new URL('../public/index.html', import.meta.url), 'utf8');
  assert.match(html, /<script src="i18n\.mjs" type="module"><\/script>/);
  assert.match(html, /id="langToggle"/);
  assert.match(html, /src="assets\/micro-preview\.jpg"/);
  assert.match(html, /src="assets\/spider-preview\.jpg"/);
  assert.ok(fs.existsSync(new URL('../public/assets/micro-preview.jpg', import.meta.url)));
  assert.ok(fs.existsSync(new URL('../public/assets/spider-preview.jpg', import.meta.url)));
});

test('Cosmic 3D i18n covers every zone, skill, upgrade, talent, quest, cosmetic, landmark, contract, event, track, and UI key in RU and EN', async () => {
  const {
    COSMIC_UI,
    COSMIC_ZONES_EN,
    COSMIC_SKILLS_EN,
    COSMIC_UPGRADES_EN,
    COSMIC_TALENTS_EN,
    COSMIC_QUESTS_EN,
    COSMIC_COSMETICS_EN,
    COSMIC_LANDMARKS_EN,
    COSMIC_CONTRACTS_EN,
    COSMIC_EVENTS_EN,
    COSMIC_TRACKS_EN,
    cosmicT,
    cosmicZone,
    cosmicQuest,
    translateCosmicSaveMessage,
  } = await import('../public/cosmic/i18n.mjs');
  const {ZONES, UPGRADES, TALENTS, QUESTS, COSMETICS, SKILLS, LANDMARKS, CONTRACTS, EVENT_NAMES} = await import('../public/cosmic/config.mjs');
  const {MUSIC_TRACKS} = await import('../public/cosmic/audio.mjs');

  assert.deepEqual(Object.keys(COSMIC_UI.en).sort(), Object.keys(COSMIC_UI.ru).sort());
  assert.deepEqual(Object.keys(COSMIC_UI.en.staticHud).sort(), Object.keys(COSMIC_UI.ru.staticHud).sort());
  assert.deepEqual(Object.keys(COSMIC_UI.en.staticHud.tabs).sort(), Object.keys(COSMIC_UI.ru.staticHud.tabs).sort());

  for (const z of ZONES) assert.ok(COSMIC_ZONES_EN[z.id]?.name, `missing EN zone ${z.id}`);
  for (const sId of Object.keys(SKILLS)) assert.ok(COSMIC_SKILLS_EN[sId], `missing EN skill ${sId}`);
  for (const u of UPGRADES) assert.ok(COSMIC_UPGRADES_EN[u.id]?.name, `missing EN upgrade ${u.id}`);
  for (const t of TALENTS) assert.ok(COSMIC_TALENTS_EN[t.id]?.name, `missing EN talent ${t.id}`);
  for (const q of QUESTS) assert.ok(COSMIC_QUESTS_EN[q.id]?.title, `missing EN quest ${q.id}`);
  for (const c of COSMETICS) assert.ok(COSMIC_COSMETICS_EN[c.id]?.name, `missing EN cosmetic ${c.id}`);
  for (const l of LANDMARKS) assert.ok(COSMIC_LANDMARKS_EN[l.id], `missing EN landmark ${l.id}`);
  for (const c of CONTRACTS) assert.ok(COSMIC_CONTRACTS_EN[c.id]?.name, `missing EN contract ${c.id}`);
  for (const evId of Object.keys(EVENT_NAMES)) assert.ok(COSMIC_EVENTS_EN[evId], `missing EN event ${evId}`);
  for (const tr of MUSIC_TRACKS) assert.ok(COSMIC_TRACKS_EN[tr.id], `missing EN track ${tr.id}`);

  assert.equal(cosmicT('en').pauseTitle, 'Paused.');
  assert.equal(cosmicZone(ZONES[0], 'en').name, 'Azure Cradle');
  assert.equal(cosmicQuest(QUESTS[0], 'en').title, 'First Light');
  assert.equal(
    translateCosmicSaveMessage('Локальное хранилище недоступно.', 'en'),
    'Local storage is unavailable.',
  );
});

test('Spider Corner i18n covers every species, biome, food, morph, shelter, substrate, frame, decor, quest, achievement, ambience, and dynamic text', async () => {
  const {
    SPIDER_UI,
    SPIDER_SPECIES_EN,
    SPIDER_BIOMES_EN,
    SPIDER_FOODS_EN,
    SPIDER_MORPHS_EN,
    SPIDER_SHELTERS_EN,
    SPIDER_SUBSTRATES_EN,
    SPIDER_FRAMES_EN,
    SPIDER_DECOR_EN,
    SPIDER_AMBIENCE_EN,
    SPIDER_QUESTS_EN,
    SPIDER_ACHIEVEMENTS_EN,
    spiderT,
    spiderPetDisplayName,
    translateSpiderDynamicText,
  } = await import('../public/spider/game/i18n.mjs');
  const {species, biomes} = await import('../public/spider/game/catalog.mjs');
  const {
    SHELTER_STYLES,
    SUBSTRATE_STYLES,
    SPIDER_MORPHS,
    FRAME_STYLES,
    DECOR_PROPS,
  } = await import('../public/spider/game/terrarium-custom.mjs');
  const {QUEST_TEMPLATES, ACHIEVEMENTS, BUG_SHOP_PRICES} = await import('../public/spider/game/tamagotchi.mjs');
  const {AMBIENCE_MODES} = await import('../public/spider/game/audio-ambience.mjs');

  assert.deepEqual(Object.keys(SPIDER_UI.en).sort(), Object.keys(SPIDER_UI.ru).sort());
  for (const s of species) assert.ok(SPIDER_SPECIES_EN[s.id]?.name, `missing EN species ${s.id}`);
  for (const b of biomes) assert.ok(SPIDER_BIOMES_EN[b.id]?.name, `missing EN biome ${b.id}`);
  for (const k of Object.keys(BUG_SHOP_PRICES)) assert.ok(SPIDER_FOODS_EN[k]?.short, `missing EN food ${k}`);
  for (const m of SPIDER_MORPHS) assert.ok(SPIDER_MORPHS_EN[m.id]?.name, `missing EN morph ${m.id}`);
  for (const sh of SHELTER_STYLES) assert.ok(SPIDER_SHELTERS_EN[sh.id]?.name, `missing EN shelter ${sh.id}`);
  for (const sb of SUBSTRATE_STYLES) assert.ok(SPIDER_SUBSTRATES_EN[sb.id]?.name, `missing EN substrate ${sb.id}`);
  for (const fr of FRAME_STYLES) assert.ok(SPIDER_FRAMES_EN[fr.id]?.name, `missing EN frame ${fr.id}`);
  for (const dc of DECOR_PROPS) assert.ok(SPIDER_DECOR_EN[dc.id]?.name, `missing EN decor ${dc.id}`);
  for (const q of QUEST_TEMPLATES) assert.ok(SPIDER_QUESTS_EN[q.id]?.title, `missing EN quest ${q.id}`);
  for (const a of ACHIEVEMENTS) assert.ok(SPIDER_ACHIEVEMENTS_EN[a.id]?.title, `missing EN achievement ${a.id}`);
  for (const am of AMBIENCE_MODES) assert.ok(SPIDER_AMBIENCE_EN[am.id]?.name, `missing EN ambience ${am.id}`);

  assert.equal(spiderT('en', 'dayLabel', {n: 4}), 'Day 4');
  assert.equal(spiderPetDisplayName({name: 'Пиксель'}, 'en'), 'Pixel');
  assert.equal(spiderPetDisplayName({name: 'Luna'}, 'en'), 'Luna');
  assert.equal(
    translateSpiderDynamicText('Мох освежён тонкой росой (+18% влажности, +5 росинок).', 'en'),
    'Moss refreshed with fine dew (+18% humidity, +5 dewdrops).',
  );
  assert.equal(
    translateSpiderDynamicText('Террариум сияет чистотой! +7 росинок и довольный паучок. ★ Достижение: «Безупречный уют» (+20 росинок)!', 'en'),
    'The terrarium sparkles clean! +7 dewdrops and a happy spider. ★ Achievement: "Spotless Nest" (+20 dewdrops)!',
  );
  assert.equal(
    translateSpiderDynamicText('Не удалось открыть террариум.', 'en'),
    'Could not open the terrarium.',
  );
});

test('MICRO wires shared language persistence, RU/EN toggles, and full RU/EN UI dictionaries without hardcoded Russian float labels', () => {
  const html = fs.readFileSync(new URL('../public/micro.html', import.meta.url), 'utf8');
  assert.match(html, /const LANG_KEY='h3h\.lang\.v1';/);
  assert.match(html, /id="menuLang"/);
  assert.match(html, /id="hudLang"/);
  assert.match(html, /function applyMicroLang\(next\)/);
  assert.doesNotMatch(html, /'ЭВОЛЮЦИЯ '\+b\.tier/);
  assert.doesNotMatch(html, /'ЗАХВАТ','#ffe2aa'/);

  // Extract MICRO_UI object safely by checking key parity between ru and en blocks
  const ruBlock = html.match(/const MICRO_UI=\{\n ru:\{([\s\S]*?)\n \},\n en:\{([\s\S]*?)\n \}\n\};/);
  assert.ok(ruBlock, 'MICRO_UI ru/en blocks should exist');
  const extractKeys = (block) => [...block.matchAll(/(?:^|[,{\n]\s*)([a-zA-Z0-9_]+):'/g)].map((m) => m[1]).sort();
  assert.deepEqual(extractKeys(ruBlock[2]), extractKeys(ruBlock[1]), 'MICRO_UI ru and en keys must match');
});

test('Explorer Passport parses Cosmic 3D, MICRO, and Spider Corner saves defensively without mutating storage', async () => {
  const {
    PASSPORT_STORAGE_KEYS,
    parseCosmicSave,
    parseMicroSave,
    parseSpiderSave,
    collectExplorerPassport,
    formatPassportCopy,
  } = await import('../public/passport.mjs');

  // Empty & corrupted saves
  assert.equal(parseCosmicSave(null).started, false);
  assert.equal(parseCosmicSave('{broken').started, false);
  assert.equal(parseMicroSave('not-json').started, false);
  assert.equal(parseSpiderSave('{}').started, false);

  // Cosmic 3D falls back to backup if main save is corrupted
  const cosmicBackup = JSON.stringify({
    version: 3,
    level: 12,
    stardust: 1420,
    discoveries: ['home', 'garden', 'forge', 'forge', 'invalid_id'],
    claimed: ['first_light', 'grow', 'echo_one'],
    stats: {orbs: 280},
    savedAt: 1730000000000,
  });
  const cosmic = parseCosmicSave('{corrupted', cosmicBackup);
  assert.equal(cosmic.started, true);
  assert.equal(cosmic.level, 12);
  assert.equal(cosmic.stardust, 1420);
  assert.equal(cosmic.beacons, 3);
  assert.equal(cosmic.quests, 3);
  assert.ok(cosmic.progressPct > 0 && cosmic.progressPct <= 100);

  // MICRO save with biomes & evolution
  const micro = parseMicroSave(JSON.stringify({
    version: 3,
    p: {
      level: 4,
      xp: 1350,
      dna: 320,
      diet: 'all',
      skin: 'lumina',
      kills: 9,
      eaten: 64,
      biomesSeen: ['nursery', 'bloom', 'reef', 'venom', 'unknown'],
      won: false,
    },
  }));
  assert.equal(micro.started, true);
  assert.equal(micro.stage, 4);
  assert.equal(micro.dna, 320);
  assert.equal(micro.biomes, 4);
  assert.equal(micro.skin, 'lumina');
  assert.equal(micro.diet, 'all');

  // Spider Corner save sanitizes pet name and computes age & hunts
  const now = 1730600000000;
  const fiveDaysAgo = now - 5 * 864e5 - 1000;
  const spider = parseSpiderSave(
    JSON.stringify({
      name: '  <Пиксель>  ',
      species: 'weaver',
      born: fiveDaysAgo,
      updated: now - 1000,
      xp: 80,
      molts: 3,
      dewdrops: 95,
      streak: 4,
      trust: 62,
      observations: {jumper: 2, weaver: 5, funnel: 0},
      stats: {feeds: 4},
    }),
    now,
  );
  assert.equal(spider.started, true);
  assert.equal(spider.name, 'Пиксель');
  assert.equal(spider.species, 'weaver');
  assert.equal(spider.ageDays, 6);
  assert.equal(spider.stage, 2);
  assert.equal(spider.molts, 3);
  assert.equal(spider.hunts, 7);

  // Storage throwing errors degrades gracefully to 0 active worlds
  const brokenStorage = {
    getItem() {
      throw new Error('SecurityError');
    },
  };
  const emptySummary = collectExplorerPassport(brokenStorage, now);
  assert.equal(emptySummary.activeWorlds, 0);
  assert.equal(emptySummary.rank.code, 'ORB-00');
  assert.equal(formatPassportCopy(emptySummary, 'ru').rankTitle, 'Гость орбиты');
  assert.equal(formatPassportCopy(emptySummary, 'en').rankTitle, 'Orbit Visitor');

  // Populated storage across all 3 worlds
  const storeMap = new Map([
    [PASSPORT_STORAGE_KEYS.cosmic, cosmicBackup],
    [
      PASSPORT_STORAGE_KEYS.micro,
      JSON.stringify({
        version: 3,
        p: {level: 7, xp: 6800, dna: 910, diet: 'meat', skin: 'armored', biomesSeen: ['nursery', 'bloom', 'reef', 'venom', 'storm', 'abyss'], won: true},
      }),
    ],
    [
      PASSPORT_STORAGE_KEYS.spider,
      JSON.stringify({
        name: 'Пиксель',
        species: 'jumper',
        born: now - 10 * 864e5,
        updated: now - 500,
        xp: 180,
        molts: 7,
        stats: {feeds: 14},
      }),
    ],
  ]);
  const mockStorage = {
    getItem: (k) => storeMap.get(k) ?? null,
    setItem() {
      throw new Error('Passport must never write to localStorage');
    },
  };

  const fullSummary = collectExplorerPassport(mockStorage, now);
  assert.equal(fullSummary.activeWorlds, 3);
  assert.ok(['ORB-03', 'ORB-MAX'].includes(fullSummary.rank.code));

  const ruCopy = formatPassportCopy(fullSummary, 'ru');
  const enCopy = formatPassportCopy(fullSummary, 'en');
  assert.equal(ruCopy.cards.length, 3);
  assert.equal(enCopy.cards.length, 3);
  assert.equal(ruCopy.cards[0].primary, 'Ур. 12');
  assert.equal(enCopy.cards[0].primary, 'Lv. 12');
  assert.equal(ruCopy.cards[1].primary, 'Этап 7 / 7');
  assert.equal(enCopy.cards[1].primary, 'Stage 7 / 7');
  assert.equal(ruCopy.cards[2].primary, 'Пиксель');
  assert.equal(enCopy.cards[2].primary, 'Pixel');
  assert.match(ruCopy.cards[2].meta, /14 охот/);
  assert.match(enCopy.cards[2].meta, /14 hunts/);

  // Verify index.html & enhance.css wiring
  const html = fs.readFileSync(new URL('../public/index.html', import.meta.url), 'utf8');
  const css = fs.readFileSync(new URL('../public/enhance.css', import.meta.url), 'utf8');
  assert.match(html, /<script src="passport\.mjs" type="module"><\/script>/);
  assert.match(html, /id="explorerPassport"/);
  assert.match(css, /\.passport-grid/);
  assert.match(css, /\.passport-meter-fill/);
});

test('shouldShowBackToTop triggers strictly past 500px and index.html, enhance.css, and i18n wire the floating control', async () => {
  const {shouldShowBackToTop} = await import('../public/enhance.mjs');

  assert.equal(shouldShowBackToTop(0), false);
  assert.equal(shouldShowBackToTop(499), false);
  assert.equal(shouldShowBackToTop(500), false);
  assert.equal(shouldShowBackToTop(501), true);
  assert.equal(shouldShowBackToTop(1400), true);
  assert.equal(shouldShowBackToTop(-20), false);
  assert.equal(shouldShowBackToTop(Number.NaN), false);
  assert.equal(shouldShowBackToTop(320, 300), true);

  const html = fs.readFileSync(new URL('../public/index.html', import.meta.url), 'utf8');
  const css = fs.readFileSync(new URL('../public/enhance.css', import.meta.url), 'utf8');
  const i18nSrc = fs.readFileSync(new URL('../public/i18n.mjs', import.meta.url), 'utf8');

  assert.match(html, /<button[^>]*id="backToTop"[^>]*class="back-to-top"|<button[^>]*class="back-to-top"[^>]*id="backToTop"/);
  assert.match(css, /\.back-to-top\.is-visible/);
  assert.match(css, /body\.calm\s+\.back-to-top/);
  assert.match(i18nSrc, /backToTopLabel:\s*'Наверх'/);
  assert.match(i18nSrc, /backToTopLabel:\s*'Top'/);
});




