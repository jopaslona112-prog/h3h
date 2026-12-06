import {
  C,
  he,
  fe,
  pe,
  k,
  le
} from './runtime.mjs';
import {
  _e,
  ve,
  Ae,
  je
} from './store.mjs';
import {
  Pe,
  Fe,
  Be
} from './habitat.mjs';
import {
  PetTab,
  PantryTab,
  CustomizeTab,
  QuestsTab,
  JournalTab
} from './collection.mjs';
import {speciesById} from './catalog.mjs';
import {
  triggerSpiderActivity,
  triggerSpiderAction,
  startFireflyGame,
  stopFireflyGame
} from './simulation.mjs';
import {resetSilkTrails, CORNER_IDS} from './silk-web.mjs';
import {createHungerAudioEngine, computeHungerAudioProfile} from './audio-hunger.mjs';
import {createMossAudioEngine} from './audio-moss.mjs';
import {AMBIENCE_MODES, createAmbienceAudioEngine} from './audio-ambience.mjs';
import {
  resolveBrowserLanguage,
  readQueryLanguage,
  readStoredLanguage,
  saveStoredLanguage
} from '../../lang-core.mjs';
import {
  spiderT,
  spiderPetDisplayName,
  spiderSpecies,
  spiderStageName,
  spiderAmbience,
  translateSpiderDynamicText
} from './i18n.mjs';

const h = C.createElement;
const FOOD_KEYS = Object.keys(_e);

function SvgIcon({name, size = 16}) {
  const props = {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.85,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    'aria-hidden': 'true'
  };
  switch (name) {
    case 'feed':
      return h('svg', props,
        h('ellipse', {cx: 12, cy: 13, rx: 4, ry: 5}),
        h('path', {d: 'M12 8V4M9 5.5 7 3.5M15 5.5l2-2M8 11l-4-1.5M16 11l4-1.5M8 15l-4 2M16 15l4 2'})
      );
    case 'mist':
      return h('svg', props,
        h('path', {d: 'M12 3.5C12 3.5 6.5 10.2 6.5 14.3a5.5 5.5 0 0 0 11 0C17.5 10.2 12 3.5 12 3.5Z'}),
        h('path', {d: 'M10 15.2a2.2 2.2 0 0 0 2 1.8'})
      );
    case 'clean':
      return h('svg', props,
        h('path', {d: 'M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3Z'}),
        h('path', {d: 'M18.5 16.5l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8.8-2.2Z'})
      );
    case 'lamp':
      return h('svg', props,
        h('path', {d: 'M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3Z'})
      );
    case 'firefly':
      return h('svg', props,
        h('circle', {cx: 12, cy: 12, r: 3.2}),
        h('path', {d: 'M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1'})
      );
    case 'special':
      return h('svg', props,
        h('path', {d: 'M9 18V6l11-2v12'}),
        h('circle', {cx: 6.5, cy: 18, r: 2.5}),
        h('circle', {cx: 17.5, cy: 16, r: 2.5})
      );
    case 'pet':
      return h('svg', props,
        h('path', {d: 'M12 20.5s-7-4.4-7-10.2A4.3 4.3 0 0 1 12 7a4.3 4.3 0 0 1 7 3.3c0 5.8-7 10.2-7 10.2Z'})
      );
    case 'sleep':
      return h('svg', props,
        h('path', {d: 'M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z'})
      );
    case 'dew':
      return h('svg', props,
        h('path', {d: 'M12 2.8C12 2.8 6.8 9.2 6.8 13.8a5.2 5.2 0 1 0 10.4 0C17.2 9.2 12 2.8 12 2.8Z'})
      );
    default:
      return null;
  }
}

function SpiderGameApp() {
  const [pet, setPet] = C.useState(null);
  const [errorMsg, setErrorMsg] = C.useState('');
  const [busy, setBusy] = C.useState(false);
  const [hunting, setHunting] = C.useState(false);
  const [selectedFood, setSelectedFood] = C.useState('fly');
  const [toast, setToast] = C.useState('');
  const [activity, setActivity] = C.useState('Знакомится с уютным террариумом');
  const [placing, setPlacing] = C.useState(false);
  const [renameOpen, setRenameOpen] = C.useState(false);
  const [helpOpen, setHelpOpen] = C.useState(false);
  const [soundOn, setSoundOn] = C.useState(false);
  const [ambienceMode, setAmbienceMode] = C.useState(() => {
    try {
      const saved = localStorage.getItem('spider-nook.ambience.v1');
      if (saved && AMBIENCE_MODES.some((m) => m.id === saved)) return saved;
    } catch {}
    return 'auto';
  });
  const [activeTab, setActiveTab] = C.useState('pet');
  const [miniActive, setMiniActive] = C.useState(false);
  const [lang, setLang] = C.useState(() => resolveBrowserLanguage());

  const sceneRef = C.useRef(Pe());
  const habitatApiRef = C.useRef(null);
  const toastTimerRef = C.useRef(null);
  const inFlightRef = C.useRef(false);
  const audioCtxRef = C.useRef(null);
  const hungerAudioRef = C.useRef(null);
  const mossAudioRef = C.useRef(null);
  const ambienceAudioRef = C.useRef(null);

  const showToast = C.useCallback((msg) => {
    setToast(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(''), 4300);
  }, []);

  const handleActivity = C.useCallback((text) => setActivity(text), []);

  const refreshPet = C.useCallback(async () => {
    try {
      const res = await Ae();
      setPet(res.pet);
      setErrorMsg('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Не удалось открыть террариум.');
    }
  }, []);

  C.useEffect(() => {
    document.documentElement.lang = lang;
    document.title = spiderT(lang, 'pageTitle');
    const desc = document.querySelector('meta[name="description"]');
    if (desc) desc.setAttribute('content', spiderT(lang, 'pageDesc'));
  }, [lang]);

  C.useEffect(() => {
    const onLanguageChange = () => {
      if (readQueryLanguage() || readStoredLanguage()) return;
      setLang(resolveBrowserLanguage());
    };
    window.addEventListener('languagechange', onLanguageChange);
    return () => window.removeEventListener('languagechange', onLanguageChange);
  }, []);

  const toggleLanguage = C.useCallback(() => {
    setLang((prev) => {
      const next = prev === 'en' ? 'ru' : 'en';
      saveStoredLanguage(next);
      return next;
    });
  }, []);

  C.useEffect(() => {
    refreshPet();
    const onFocus = () => {
      if (!inFlightRef.current) refreshPet();
    };
    const interval = setInterval(onFocus, 60000);
    window.addEventListener('focus', onFocus);
    return () => {
      clearInterval(interval);
      window.removeEventListener('focus', onFocus);
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      audioCtxRef.current?.close?.();
    };
  }, [refreshPet]);

  C.useEffect(() => {
    if (!renameOpen && !helpOpen) return;
    const onKey = (ev) => {
      if (ev.key === 'Escape') {
        setRenameOpen(false);
        setHelpOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [renameOpen, helpOpen]);

  const getAudioCtx = C.useCallback(() => {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      audioCtxRef.current ??= new AC();
      if (audioCtxRef.current.state === 'suspended') {
        audioCtxRef.current.resume().catch(() => {});
      }
      return audioCtxRef.current;
    } catch {
      return null;
    }
  }, []);

  C.useEffect(() => {
    hungerAudioRef.current = createHungerAudioEngine(getAudioCtx);
    mossAudioRef.current = createMossAudioEngine(getAudioCtx);
    ambienceAudioRef.current = createAmbienceAudioEngine(getAudioCtx);
    const onVis = () => {
      hungerAudioRef.current?.update({hidden: document.hidden});
      mossAudioRef.current?.setConfig({hidden: document.hidden});
      ambienceAudioRef.current?.setConfig({hidden: document.hidden});
    };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      document.removeEventListener('visibilitychange', onVis);
      hungerAudioRef.current?.dispose();
      hungerAudioRef.current = null;
      mossAudioRef.current?.dispose();
      mossAudioRef.current = null;
      ambienceAudioRef.current?.dispose();
      ambienceAudioRef.current = null;
    };
  }, [getAudioCtx]);

  C.useEffect(() => {
    hungerAudioRef.current?.update({
      enabled: soundOn,
      hunger: pet?.hunger,
      sleeping: !!pet?.sleeping,
      hidden: document.hidden
    });
    mossAudioRef.current?.setConfig({
      enabled: soundOn,
      hidden: document.hidden
    });
    ambienceAudioRef.current?.setConfig({
      enabled: soundOn,
      hidden: document.hidden,
      mode: ambienceMode,
      biome: pet?.biome || 'forest',
      lighting: pet?.lighting || 'day',
      substrate: pet?.decor?.substrate || 'moss',
      hydration: pet?.hydration ?? 78
    });
  }, [soundOn, ambienceMode, pet?.hunger, pet?.sleeping, pet?.biome, pet?.lighting, pet?.decor?.substrate, pet?.hydration]);

  const handleSelectAmbience = C.useCallback((nextMode) => {
    setAmbienceMode(nextMode);
    try {
      localStorage.setItem('spider-nook.ambience.v1', nextMode);
    } catch {}
    if (!soundOn) {
      getAudioCtx();
      setSoundOn(true);
    }
    const found = AMBIENCE_MODES.find((m) => m.id === nextMode);
    if (found) {
      const locFound = spiderAmbience(found, lang);
      showToast(spiderT(lang, 'ambienceToast', {detail: locFound.detail}));
    }
  }, [soundOn, getAudioCtx, showToast, lang]);

  const onMotionStep = C.useCallback((dt, sample, now) => {
    const mossSt = mossAudioRef.current?.step(dt, sample, now) || null;
    const ambSt = ambienceAudioRef.current?.step(dt, sample) || null;
    if (!mossSt) return null;
    return {...mossSt, ambience: ambSt};
  }, []);

  const playChime = C.useCallback((freqA = 600, freqB = 980) => {
    if (!soundOn) return;
    try {
      const ctx = getAudioCtx();
      if (!ctx) return;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freqA, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(freqB, ctx.currentTime + 0.11);
      gain.gain.setValueAtTime(0.035, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.18);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.2);
    } catch {}
  }, [soundOn, getAudioCtx]);

  const playMistSound = C.useCallback(() => {
    if (!soundOn) return;
    try {
      const ctx = getAudioCtx();
      if (!ctx) return;
      const len = Math.floor(ctx.sampleRate * 0.28);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const ch = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        ch[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.42));
      }
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(3400, ctx.currentTime);
      filter.Q.setValueAtTime(0.9, ctx.currentTime);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.055, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.27);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      src.start();
    } catch {}
  }, [soundOn, getAudioCtx]);

  const act = C.useCallback(async (action, payload = {}) => {
    if (inFlightRef.current || !pet) return null;
    const nonBlocking = [
      'daily', 'rename', 'eat', 'wake', 'lighting', 'clear_web', 'decor',
      'lamp', 'buy_bug', 'unlock_decor', 'unlock_morph', 'claim_quest',
      'minigame_reward', 'mist', 'clean'
    ];
    if (sceneRef.current.food && !nonBlocking.includes(action)) {
      showToast('Паучок занят охотой. Дайте ему секунду.');
      return null;
    }
    if (!sceneRef.current.food && performance.now() < sceneRef.current.until && ![...nonBlocking, 'species', 'biome'].includes(action)) {
      showToast('Паучок занят. Дайте ему секунду.');
      return null;
    }
    inFlightRef.current = true;
    setBusy(true);
    try {
      const prevHunger = pet.hunger;
      const res = await je({
        action,
        ...payload,
        requestId: crypto.randomUUID()
      });
      setPet(res.pet);
      setErrorMsg('');
      if (res.message) showToast(res.message);

      if (action === 'mist') {
        habitatApiRef.current?.triggerMistFx?.();
        playMistSound();
        ambienceAudioRef.current?.triggerMistDrips?.();
      } else if (action === 'claim_quest' || action === 'minigame_reward' || action === 'daily') {
        playChime(660, 1180);
      } else {
        playChime();
      }

      if (action === 'eat' && soundOn && prevHunger <= 30 && res.pet.hunger > prevHunger) {
        hungerAudioRef.current?.playReliefTone();
      }

      const s = sceneRef.current;
      const now = performance.now();

      if (action === 'clear_web' && s.silk) {
        resetSilkTrails(s.silk, res.pet.silkCorners);
      }
      if (action === 'eat' && s.silk && res.pet.silkCorners) {
        for (const cid of CORNER_IDS) {
          s.silk.corners[cid] = Math.max(s.silk.corners[cid] || 0, res.pet.silkCorners[cid] || 0);
        }
        s.silk.cornerVersion++;
      }
      if (action === 'feed') {
        const preyData = res.pet.prey;
        s.mode = 'awake';
        s.hiding = false;
        s.coaxUntil = now + 24000;
        s.food = Fe(preyData.kind, preyData.x, preyData.y);
        s.target = preyData.x;
        s.targetY = preyData.y;
        s.started = now;
        s.clip = 'walk';
        s.facing = preyData.x > s.x ? 1 : -1;
        setActivity('Заметил жучка и начал охоту');
        setHunting(true);
        setPlacing(false);
      }
      if (action === 'pet' || action === 'play') {
        if (s.hiding) {
          s.hiding = false;
          s.coaxUntil = now + 24000;
          s.target = Math.max(430, s.x + 190);
          s.targetY = 550;
        } else {
          s.coaxUntil = Math.max(s.coaxUntil || 0, now + 15000);
        }
      }
      if (action === 'play' && soundOn) {
        mossAudioRef.current?.triggerScuttleBurst({
          species: res.pet.species,
          biome: res.pet.biome,
          moodState: res.pet.moodState,
          scale: s.scale,
          clip: 'jump',
          x: s.x,
          y: s.y
        });
      }
      if (action === 'pet') {
        s.mode = 'awake';
        s.target = Math.max(s.target, 320);
        s.clip = 'joy';
        s.started = now;
        s.until = now + 800;
        s.reaction = res.pet.moodState === 'joyful' ? '✦ ♥' : '♥';
        s.reactionUntil = now + 2100;
        setActivity('Доволен поглаживаниями');
      } else if (action === 'play') {
        s.mode = 'awake';
        s.target = Math.max(s.target, 340);
        s.clip = res.pet.species === 'jumper' ? 'dance' : 'jump';
        s.activityKind = res.pet.species === 'jumper' ? 'dance' : '';
        s.started = now;
        s.until = now + (res.pet.species === 'jumper' ? 2800 : 750);
        s.reaction = res.pet.species === 'jumper' ? '♪ Танец!' : 'Ура!';
        s.reactionUntil = now + 1800;
        setActivity(res.pet.species === 'jumper' ? 'Танцует паучий танец!' : 'Весело играет с вами');
      } else if (action === 'mist' && !s.food && s.mode === 'awake' && !s.minigame?.active) {
        if (res.pet.decor?.props?.waterdish !== false) {
          triggerSpiderAction(s, res.pet, 'drink', now);
          setActivity(s.activity);
        } else {
          s.reaction = 'Свежо!';
          s.reactionUntil = now + 1800;
        }
      } else if (action === 'lamp' && res.pet.lampOn && !s.food && s.mode === 'awake' && !s.minigame?.active) {
        triggerSpiderAction(s, res.pet, 'bask', now);
        setActivity(s.activity);
      } else if (action === 'clean' && !s.food && s.mode === 'awake' && !s.minigame?.active) {
        s.reaction = 'Уютно!';
        s.reactionUntil = now + 1800;
      } else if (action === 'sleep') {
        s.mode = 'going-home';
        s.hiding = false;
        s.until = 0;
        s.clip = 'walk';
        s.started = now;
        setActivity('Уходит отдыхать в укрытие');
        setPlacing(false);
      } else if (action === 'wake') {
        s.mode = 'awake';
        s.hiding = false;
        s.coaxUntil = now + 20000;
        s.target = Math.min(900, s.x + 180);
        s.targetY = 552;
        s.until = 0;
        s.clip = 'walk';
        s.started = now;
        s.nextNap = now + 150000;
        s.reaction = 'Доброе утро!';
        s.reactionUntil = now + 1900;
        setActivity('Выходит из укрытия');
      } else if (action === 'eat') {
        s.finishing = false;
        setHunting(false);
      } else if (action === 'rename') {
        setRenameOpen(false);
      }
      return res.pet;
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Не получилось сохранить действие.');
      return null;
    } finally {
      inFlightRef.current = false;
      setBusy(false);
    }
  }, [pet, showToast, soundOn, playChime, playMistSound]);

  function triggerSpecialMove() {
    const s = sceneRef.current;
    const now = performance.now();
    if (!pet || s.food || s.minigame?.active) return;
    if (triggerSpiderActivity(s, pet, now)) {
      setActivity(s.activity);
      if (soundOn) {
        mossAudioRef.current?.triggerScuttleBurst({
          species: pet.species,
          biome: pet.biome,
          moodState: pet.moodState,
          scale: s.scale,
          clip: s.clip,
          x: s.x,
          y: s.y
        });
      }
    }
  }

  function triggerAnimByKind(animKind) {
    const s = sceneRef.current;
    const now = performance.now();
    if (!pet || s.food || s.minigame?.active) return;
    if (triggerSpiderAction(s, pet, animKind, now)) {
      setActivity(s.activity);
      if (soundOn) {
        mossAudioRef.current?.triggerScuttleBurst({
          species: pet.species,
          biome: pet.biome,
          moodState: pet.moodState,
          scale: s.scale,
          clip: s.clip,
          x: s.x,
          y: s.y
        });
      }
    }
  }

  function handlePlantTouch(info) {
    if (!info?.actionText) return;
    setActivity(info.actionText);
    if (soundOn && pet) {
      const s = sceneRef.current;
      mossAudioRef.current?.triggerScuttleBurst({
        species: pet.species,
        biome: pet.biome,
        moodState: pet.moodState,
        scale: 0.72,
        clip: 'walk',
        x: s.x,
        y: s.y
      });
    }
  }

  function handleToggleFireflyGame() {
    const s = sceneRef.current;
    const now = performance.now();
    if (!pet || s.food) return;
    if (s.minigame?.active) {
      const score = stopFireflyGame(s);
      setMiniActive(false);
      if (score > 0) {
        void act('minigame_reward', {score});
      } else {
        showToast('Мини-игра «Огоньки» завершена.');
      }
      return;
    }
    setPlacing(false);
    if (startFireflyGame(s, now)) {
      setMiniActive(true);
      setActivity('Охотится на светлячков — кликай по огонькам в 3D!');
      showToast('Нажимай на светящиеся огоньки в 3D-террариуме (20 секунд)!');
      playChime(520, 880);
    }
  }

  const handleMiniGameCatch = C.useCallback((score) => {
    playChime(740 + Math.min(400, score * 35), 1180 + Math.min(400, score * 35));
  }, [playChime]);

  const handleMiniGameEnd = C.useCallback((finalScore) => {
    setMiniActive(false);
    void act('minigame_reward', {score: finalScore});
  }, [act]);

  function handleFeedButton() {
    if (!pet) return;
    if (pet.hunger >= 94) {
      showToast('Паучок сыт. Сейчас лучше поиграть, опрыскать мох или погладить его.');
      return;
    }
    if ((pet.inventory[selectedFood] || 0) <= 0) {
      const available = FOOD_KEYS.find((k) => (pet.inventory[k] || 0) > 0);
      if (available) {
        setSelectedFood(available);
        setPlacing(true);
      } else {
        setActiveTab('pantry');
        showToast('Жучки закончились — купи их в лавке за росинки или забери подарок дня!');
      }
      return;
    }
    setPlacing((v) => !v);
  }

  async function handleCaught() {
    const res = await act('eat');
    sceneRef.current.finishing = false;
    if (!res) {
      setHunting(false);
      refreshPet();
    }
  }

  C.useEffect(() => {
    const s = sceneRef.current;
    if (pet?.prey && !s.food && !s.finishing) {
      s.mode = 'awake';
      s.food = Fe(pet.prey.kind, pet.prey.x, pet.prey.y);
      s.until = 0;
      setHunting(true);
    }
    if (pet?.sleeping && s.mode === 'awake' && !s.food) {
      s.mode = 'going-home';
      s.until = 0;
      setActivity('Уходит отдыхать в укрытие');
    }
  }, [pet]);

  // Preserve WebMCP registration for browser tool compatibility
  const mcpRef = C.useRef({pet, act});
  mcpRef.current = {pet, act};
  C.useEffect(() => {
    const mc = document.modelContext;
    if (!mc?.registerTool) return;
    const ctrl = new AbortController();
    [
      {
        name: 'read_terrarium',
        title: 'Посмотреть паучка',
        description: 'Получить состояние текущего паучка и запас жучков.',
        inputSchema: {type: 'object', properties: {}, additionalProperties: false},
        annotations: {readOnlyHint: true, untrustedContentHint: false},
        execute: async (args) => {
          if (!args || Object.keys(args).length) throw Error('Expected an empty object');
          const p = mcpRef.current.pet;
          return p
            ? {
                name: p.name,
                stage: ve[p.stage].name,
                molts: p.molts || 0,
                sizePercent: p.sizePercent || 100,
                moodState: p.moodState || 'calm',
                moodScore: p.moodScore ?? 60,
                hydration: p.hydration ?? 78,
                cleanliness: p.cleanliness ?? 88,
                dewdrops: p.dewdrops ?? 0,
                hunger: p.hunger,
                energy: p.energy,
                trust: p.trust,
                inventory: p.inventory,
                dailyAvailable: p.dailyAvailable
              }
            : {status: 'loading'};
        }
      },
      {
        name: 'release_prey',
        title: 'Выпустить жучка',
        description: 'Потратить одного жучка и выпустить его в террариум.',
        inputSchema: {
          type: 'object',
          properties: {food: {type: 'string', enum: FOOD_KEYS}},
          required: ['food'],
          additionalProperties: false
        },
        annotations: {readOnlyHint: false, untrustedContentHint: false},
        execute: async (args) => {
          if (!args || !FOOD_KEYS.includes(args.food) || Object.keys(args).length !== 1) throw Error('Invalid food');
          const res = await mcpRef.current.act('feed', {food: args.food});
          if (!res) throw Error('Feeding unavailable');
          return {released: !!res.prey, remaining: res.inventory[args.food]};
        }
      },
      {
        name: 'claim_daily_food',
        title: 'Забрать подарок дня',
        description: 'Получить ежедневный набор из пяти жучков и 15 росинок.',
        inputSchema: {type: 'object', properties: {}, additionalProperties: false},
        annotations: {readOnlyHint: false, untrustedContentHint: false},
        execute: async (args) => {
          if (!args || Object.keys(args).length) throw Error('Expected an empty object');
          const res = await mcpRef.current.act('daily');
          if (!res) throw Error('Daily gift unavailable');
          return {inventory: res.inventory, dailyAvailable: res.dailyAvailable};
        }
      }
    ].forEach((tool) => {
      try {
        Promise.resolve(mc.registerTool(tool, {signal: ctrl.signal})).catch(() => {});
      } catch {}
    });
    return () => ctrl.abort();
  }, []);

  const stage = pet ? ve[pet.stage] : ve[0];
  const sp = spiderSpecies(speciesById(pet?.species), lang);
  const stageName = spiderStageName(pet?.stage || 0, stage, lang);
  const petDisplayName = spiderPetDisplayName(pet, lang);
  const hp = computeHungerAudioProfile(pet?.hunger, !!pet?.sleeping);
  const audioMode = !soundOn ? 'off' : hp.mode;
  const totalBugs = pet ? Object.values(pet.inventory).reduce((a, b) => a + b, 0) : 0;
  const claimable = pet?.claimableQuests || 0;

  const tabs = [
    {id: 'pet', label: spiderT(lang, 'tabPet')},
    {id: 'pantry', label: spiderT(lang, 'tabPantry'), count: totalBugs},
    {id: 'customize', label: spiderT(lang, 'tabCustomize')},
    {id: 'quests', label: spiderT(lang, 'tabQuests'), alert: claimable},
    {id: 'journal', label: spiderT(lang, 'tabJournal')}
  ];

  const displayToast = translateSpiderDynamicText(toast, lang);
  const displayError = translateSpiderDynamicText(errorMsg, lang);

  return h('div', {className: 'tama-app'},
    /* ── SLIM 56px 3-ZONE TOP HEADER ── */
    h('header', {className: 'tama-topbar'},
      h('div', {className: 'topbar-left'},
        h('a', {className: 'back-home', href: '../index.html#spider'}, '← H3H'),
        h('span', {className: 'topbar-divider', 'aria-hidden': 'true'}),
        h('h1', {className: 'app-brand'}, spiderT(lang, 'brandFirst'), h('span', null, spiderT(lang, 'brandSecond')))
      ),
      h('div', {className: 'topbar-center', 'aria-label': spiderT(lang, 'petInfoAria')},
        h('button', {
          type: 'button',
          className: 'topbar-pet-name',
          title: spiderT(lang, 'renameHint'),
          disabled: !pet,
          onClick: () => setRenameOpen(true)
        }, petDisplayName),
        h('span', {className: 'topbar-dot', 'aria-hidden': 'true'}, '·'),
        h('span', {className: 'topbar-meta'}, sp.name),
        h('span', {className: 'topbar-dot hide-sm', 'aria-hidden': 'true'}, '·'),
        h('span', {className: 'topbar-meta hide-sm'}, stageName),
        h('span', {className: 'topbar-dot hide-sm', 'aria-hidden': 'true'}, '·'),
        h('span', {className: 'topbar-meta tabular hide-sm'}, spiderT(lang, 'dayLabel', {n: pet?.ageDays || 1}))
      ),
      h('div', {className: 'topbar-right'},
        h('div', {className: 'dew-counter', title: spiderT(lang, 'dewTooltip')},
          h(SvgIcon, {name: 'dew', size: 15}),
          h('strong', {className: 'tabular'}, pet?.dewdrops ?? 0),
          h('span', {className: 'dew-unit'}, spiderT(lang, 'dewUnit'))
        ),
        h('button', {
          type: 'button',
          className: 'topbar-btn topbar-lang-btn',
          'aria-label': spiderT(lang, 'langSwitchAria'),
          title: spiderT(lang, 'langSwitchTitle'),
          'data-lang': lang,
          onClick: toggleLanguage
        },
          h('span', {className: 'lang-code' + (lang === 'ru' ? ' is-active' : '')}, 'RU'),
          h('span', {className: 'lang-sep', 'aria-hidden': 'true'}, '/'),
          h('span', {className: 'lang-code' + (lang === 'en' ? ' is-active' : '')}, 'EN')
        ),
        h('button', {
          type: 'button',
          className: 'topbar-btn' + (soundOn && hp.isCritical ? ' audio-alarm' : '') + (soundOn ? ' active' : ''),
          'aria-label': spiderT(lang, soundOn ? 'soundOnAria' : 'soundOffAria'),
          'aria-pressed': soundOn,
          'data-hunger-audio': audioMode,
          'data-ambience-mode': soundOn ? ambienceMode : 'off',
          'data-audio-alarm': (soundOn ? hp.alarmIntensity : 0).toFixed(2),
          title: spiderT(lang, soundOn ? 'soundOnTitle' : 'soundOffTitle'),
          onClick: () => {
            const next = !soundOn;
            if (next) getAudioCtx();
            setSoundOn(next);
          }
        }, soundOn ? h(fe, {size: 17}) : h(pe, {size: 17})),
        h('button', {
          type: 'button',
          className: 'topbar-btn' + (helpOpen ? ' active' : ''),
          'aria-label': spiderT(lang, 'helpAria'),
          'aria-expanded': helpOpen,
          title: spiderT(lang, 'helpTitle'),
          onClick: () => setHelpOpen((v) => !v)
        }, '?')
      )
    ),

    /* ── MAIN FULL-VIEWPORT GAME WORKSPACE ── */
    h('main', {className: 'tama-workspace'},
      /* LEFT HERO STAGE: 3D VIVARIUM + 8-BUTTON CARE DOCK */
      h('section', {className: 'vivarium-stage', 'aria-label': spiderT(lang, 'stageAria')},
        h(Be, {
          scene: sceneRef,
          habitatApiRef,
          pet,
          lang,
          placing,
          miniActive,
          selectedFood,
          onTouch: () => void act('pet'),
          onPlace: (x, y) => void act('feed', {food: selectedFood, x, y}),
          onSleep: () => void act('sleep'),
          onWake: () => void act('wake'),
          onCaught: () => void handleCaught(),
          onCancel: () => setPlacing(false),
          onToggleLighting: () => void act('lighting', {value: pet?.lighting === 'night' ? 'day' : 'night'}),
          onMiniGameCatch: handleMiniGameCatch,
          onMiniGameEnd: handleMiniGameEnd,
          onMiniGameStop: handleToggleFireflyGame,
          onPlantTouch: handlePlantTouch,
          onMotionStep,
          activity,
          onActivity: handleActivity
        }),

        h('div', {className: 'care-dock', role: 'toolbar', 'aria-label': spiderT(lang, 'careDockAria')},
          h('button', {
            type: 'button',
            className: 'dock-btn dock-primary' + (placing ? ' active' : ''),
            disabled: !pet || busy || hunting,
            onClick: handleFeedButton
          },
            h(SvgIcon, {name: 'feed', size: 17}),
            h('span', null, hunting ? spiderT(lang, 'dockHunting') : placing ? spiderT(lang, 'dockWhere') : spiderT(lang, 'dockFeed'))
          ),
          h('button', {
            type: 'button',
            className: 'dock-btn',
            disabled: !pet || busy,
            onClick: () => void act('mist')
          },
            h(SvgIcon, {name: 'mist', size: 17}),
            h('span', null, spiderT(lang, 'dockMist'))
          ),
          h('button', {
            type: 'button',
            className: 'dock-btn',
            disabled: !pet || busy,
            onClick: () => void act('clean')
          },
            h(SvgIcon, {name: 'clean', size: 17}),
            h('span', null, spiderT(lang, 'dockClean'))
          ),
          h('button', {
            type: 'button',
            className: 'dock-btn' + (pet?.lampOn ? ' is-lamp-on' : ''),
            disabled: !pet || busy,
            'aria-pressed': !!pet?.lampOn,
            onClick: () => void act('lamp')
          },
            h(SvgIcon, {name: 'lamp', size: 17}),
            h('span', null, pet?.lampOn ? spiderT(lang, 'dockLampOn') : spiderT(lang, 'dockLamp'))
          ),
          h('button', {
            type: 'button',
            className: 'dock-btn' + (miniActive ? ' is-playing' : ''),
            disabled: !pet || busy || hunting,
            'aria-pressed': miniActive,
            onClick: handleToggleFireflyGame
          },
            h(SvgIcon, {name: 'firefly', size: 17}),
            h('span', null, miniActive ? spiderT(lang, 'dockStopGame') : spiderT(lang, 'dockFireflies'))
          ),
          h('button', {
            type: 'button',
            className: 'dock-btn',
            disabled: !pet || busy || hunting || miniActive,
            onClick: triggerSpecialMove
          },
            h(SvgIcon, {name: 'special', size: 17}),
            h('span', null, sp.id === 'funnel' ? spiderT(lang, 'dockDig') : sp.id === 'weaver' ? spiderT(lang, 'dockInspect') : spiderT(lang, 'dockDance'))
          ),
          h('button', {
            type: 'button',
            className: 'dock-btn',
            disabled: !pet || busy || hunting,
            onClick: () => void act('pet')
          },
            h(SvgIcon, {name: 'pet', size: 17}),
            h('span', null, spiderT(lang, 'dockPet'))
          ),
          h('button', {
            type: 'button',
            className: 'dock-btn',
            disabled: !pet || busy || hunting,
            onClick: () => void act(pet?.sleeping ? 'wake' : 'sleep')
          },
            h(SvgIcon, {name: 'sleep', size: 17}),
            h('span', null, pet?.sleeping ? spiderT(lang, 'dockWake') : spiderT(lang, 'dockSleep'))
          )
        )
      ),

      /* RIGHT UNIFIED 5-TAB GAME CONSOLE */
      h('aside', {className: 'game-console', 'aria-label': spiderT(lang, 'consoleAria')},
        h('div', {className: 'console-tabs', role: 'tablist', 'aria-label': spiderT(lang, 'tabsAria')},
          ...tabs.map((t) => h('button', {
            key: t.id,
            type: 'button',
            role: 'tab',
            'aria-selected': activeTab === t.id,
            className: 'console-tab' + (activeTab === t.id ? ' active' : ''),
            onClick: () => setActiveTab(t.id)
          },
            h('span', null, t.label),
            t.alert > 0 && h('span', {className: 'tab-badge tabular'}, t.alert)
          ))
        ),
        h('div', {className: 'console-body', role: 'tabpanel'},
          activeTab === 'pet' && h(PetTab, {
            pet,
            lang,
            busy,
            hunting,
            onRename: () => setRenameOpen(true),
            onTriggerAnim: triggerAnimByKind
          }),
          activeTab === 'pantry' && h(PantryTab, {
            pet,
            lang,
            busy,
            hunting,
            placing,
            selectedFood,
            onSelectFood: setSelectedFood,
            onStartFeed: handleFeedButton,
            act
          }),
          activeTab === 'customize' && h(CustomizeTab, {
            pet,
            lang,
            busy,
            hunting,
            act,
            soundOn,
            ambienceMode,
            onSelectAmbience: handleSelectAmbience
          }),
          activeTab === 'quests' && h(QuestsTab, {
            pet,
            lang,
            busy,
            act
          }),
          activeTab === 'journal' && h(JournalTab, {pet, lang})
        )
      )
    ),

    displayError && h('div', {className: 'error-banner', role: 'alert'},
      h('span', null, displayError),
      h('button', {type: 'button', onClick: () => void refreshPet()},
        h(le, {size: 15}),
        spiderT(lang, 'retry')
      )
    ),

    displayToast && h('div', {className: 'tama-toast', role: 'status'}, displayToast),

    /* HELP MODAL */
    helpOpen && h('div', {className: 'modal-backdrop', onClick: () => setHelpOpen(false)},
      h('section', {
        role: 'dialog',
        'aria-modal': 'true',
        'aria-labelledby': 'help-title',
        className: 'tama-dialog',
        onClick: (ev) => ev.stopPropagation()
      },
        h('button', {
          type: 'button',
          className: 'modal-close-btn',
          'aria-label': spiderT(lang, 'closeHelpAria'),
          onClick: () => setHelpOpen(false)
        }, h(k, {size: 18})),
        h('span', {className: 'dialog-kicker'}, spiderT(lang, 'helpKicker')),
        h('h2', {id: 'help-title'}, spiderT(lang, 'helpHeading')),
        h('p', null, spiderT(lang, 'helpP1')),
        h('p', null, spiderT(lang, 'helpP2')),
        h('p', null, spiderT(lang, 'helpP3'))
      )
    ),

    /* RENAME MODAL */
    renameOpen && h('div', {className: 'modal-backdrop', onClick: () => setRenameOpen(false)},
      h('section', {
        role: 'dialog',
        'aria-modal': 'true',
        'aria-labelledby': 'rename-title',
        className: 'tama-dialog',
        onClick: (ev) => ev.stopPropagation()
      },
        h('button', {
          type: 'button',
          className: 'modal-close-btn',
          'aria-label': spiderT(lang, 'closeAria'),
          onClick: () => setRenameOpen(false)
        }, h(k, {size: 18})),
        h('span', {className: 'dialog-kicker'}, spiderT(lang, 'renameKicker')),
        h('h2', {id: 'rename-title'}, spiderT(lang, 'renameHeading')),
        h('form', {
          className: 'rename-form',
          onSubmit: (ev) => {
            ev.preventDefault();
            void act('rename', {name: new FormData(ev.currentTarget).get('name')});
          }
        },
          h('label', {htmlFor: 'pet-name'}, spiderT(lang, 'renameLabel')),
          h('input', {
            id: 'pet-name',
            name: 'name',
            autoFocus: true,
            defaultValue: petDisplayName,
            maxLength: 24,
            required: true,
            autoComplete: 'off'
          }),
          h('button', {type: 'submit', className: 'primary-cta full-width', disabled: busy}, spiderT(lang, 'renameSave'))
        )
      )
    )
  );
}

he.createRoot(document.getElementById('root')).render(h(SpiderGameApp, {}));
