import {extendPet, species, biomes, preyPosition} from './catalog.mjs';
import {applyMoltFeeding, getMoltStatus} from './molt.mjs';
import {applyPassiveMoodDecay, applyMoodEvent, getMoodStatus} from './mood.mjs';
import {applyPassiveSilkGrowth, applySilkBurst, clearSilkWebs, getSilkStatus, CORNER_IDS} from './silk-web.mjs';
import {applyDecorPatch, normalizeDecor} from './terrarium-custom.mjs';
import {
    BUG_SHOP_PRICES,
    DECOR_SHOP_COSTS,
    MORPH_SHOP_COSTS,
    normalizeTamagotchi,
    applyPassiveTamagotchiDecay,
    recordQuestProgress,
    evaluateAchievements,
    getTamagotchiSummary
} from './tamagotchi.mjs';
var ge = 864e5,
    _e = {
        fly: {
            name: `Дрозофила`,
            short: `Мушка`,
            hunger: 14,
            growth: 4,
            detail: `Лёгкий перекус`,
            image: `/assets/fly.png`
        },
        cricket: {
            name: `Сверчок`,
            short: `Сверчок`,
            hunger: 23,
            growth: 7,
            detail: `Весёлая охота`,
            image: `/assets/cricket.png`
        },
        worm: {
            name: `Мучной червь`,
            short: `Червячок`,
            hunger: 28,
            growth: 8,
            detail: `Сытный обед`,
            image: `/assets/worm.png`
        },
        beetle: {
            name: `Маленький жук`,
            short: `Жучок`,
            hunger: 20,
            growth: 6,
            detail: `Хрустящий ужин`,
            image: `/assets/beetle.png`
        }
    },
    ve = [{
        name: `Паучонок`,
        xp: 0,
        days: 0,
        scale: .68
    }, {
        name: `Юный паук`,
        xp: 20,
        days: 1,
        scale: .86
    }, {
        name: `Подросток`,
        xp: 65,
        days: 3,
        scale: 1.07
    }, {
        name: `Взрослый паук`,
        xp: 145,
        days: 7,
        scale: 1.3
    }],
    ye = class extends Error {
        constructor(e, t = 422) {
            super(e), this.status = t
        }
    };

function be(e, t) {
    let n = new Intl.DateTimeFormat(`en-CA`, {
        timeZone: t,
        year: `numeric`,
        month: `2-digit`,
        day: `2-digit`
    }).formatToParts(e);
    return [`year`, `month`, `day`].map(e => n.find(t => t.type === e).value).join(`-`)
}

function xe(e) {
    try {
        return new Intl.DateTimeFormat(`en`, {
            timeZone: e || `UTC`
        }).format(), e || `UTC`
    } catch {
        return `UTC`
    }
}

function Se(e, t) {
    return {
        name: `Пиксель`,
        born: e,
        updated: e,
        timezone: t,
        hunger: 56,
        energy: 82,
        trust: 25,
        xp: 0,
        inventory: {
            fly: 6,
            cricket: 2,
            worm: 2,
            beetle: 1
        },
        lastDaily: ``,
        streak: 0,
        lastFeed: 0,
        lastCare: 0,
        socialDate: ``,
        socialXp: 0,
        recentActions: []
    }
}

function Ce(e, t) {
    let n = extendPet(structuredClone(e)),
        r = Math.max(0, Math.min(t - n.updated, ge * 14));
    let i = be(t, n.timezone);
    normalizeTamagotchi(n, i);
    n.hunger = Math.max(12, n.hunger - r / ge * 22), n.energy = Math.min(100, n.energy + r / ge * 60 + (n.sleepStarted ? r / 1e3 * .15 : 0)), n.updated = Math.max(n.updated, t);
    applyPassiveTamagotchiDecay(n, r);
    applyPassiveMoodDecay(n, r, t);
    applyPassiveSilkGrowth(n, r, t);
    return n.socialDate !== i && (n.socialDate = i, n.socialXp = 0), n
}

function we(e, t) {
    let n = 0;
    return ve.forEach((r, i) => {
        e.xp >= r.xp && t - e.born >= r.days * 864e5 && (n = i)
    }), n
}

function Te(e, t) {
    let n = we(e, t),
        r = ve[n + 1],
        i = Math.max(0, (t - e.born) / ge),
        m = getMoltStatus({
            ...e,
            stage: n
        }),
        md = getMoodStatus(e, t),
        sk = getSilkStatus(e),
        tg = getTamagotchiSummary(e);
    return {
        ...e,
        recentActions: [],
        hunger: Math.round(e.hunger),
        energy: Math.round(e.energy),
        trust: Math.round(e.trust),
        stage: n,
        ageDays: Math.floor(i) + 1,
        sleeping: !!e.sleepStarted,
        dailyAvailable: e.lastDaily !== be(t, e.timezone),
        growthPercent: r ? Math.round(Math.min(1, e.xp / r.xp) * 70 + Math.min(1, i / r.days) * 30) : 100,
        daysToNext: r ? Math.max(0, Math.ceil(r.days - i)) : 0,
        xpToNext: r ? Math.max(0, r.xp - e.xp) : 0,
        molts: m.molts,
        maxMolts: m.maxMolts,
        moltFood: m.moltFood,
        moltProgress: m.moltProgress,
        moltRemaining: m.moltRemaining,
        nextMoltThreshold: m.nextThreshold,
        sizeScale: m.sizeScale,
        sizePercent: m.sizePercent,
        moodScore: md.score,
        moodState: md.state,
        moodLabel: md.label,
        moodShort: md.short,
        moodIcon: md.icon,
        moodThought: md.thought,
        shouldHide: md.shouldHide,
        huntStreak: md.huntStreak,
        recentInteractions: md.recentInteractions,
        silkCorners: sk.corners,
        silkCoverage: sk.coverage,
        silkPercent: sk.percent,
        silkStrands: sk.strands,
        silkStageLabel: sk.stageLabel,
        decor: normalizeDecor(e.decor),
        ...tg,
        serverTime: t
    }
}

function Ee(e, t, n) {
    let r = Ce(e, n),
        i = be(n, r.timezone);
    if (t.requestId && r.recentActions.includes(t.requestId)) return {
        pet: r,
        message: `Действие уже сохранено.`
    };
    let a = ``;
    if (t.action === `daily`) {
        if (r.lastDaily === i) throw new ye(`Сегодняшний подарок уже у вас. Новый появится завтра.`, 409);
        let e = new Date(Date.parse(i + `T12:00:00Z`) - ge).toISOString().slice(0, 10);
        r.streak = r.lastDaily === e ? r.streak + 1 : 1, r.lastDaily = i, r.inventory.fly += 2, r.inventory.cricket++, r.inventory.worm++, r.inventory.beetle++, r.xp += 2, r.dewdrops += 15, applyMoodEvent(r, `daily`, n), a = `Подарок открыт! +5 жучков и +15 росинок.`
    } else if (t.action === `feed`) {
        if (typeof t.food != `string` || !Object.hasOwn(_e, t.food)) throw new ye(`Выберите жучка.`);
        if (r.inventory[t.food] <= 0) throw new ye(`Эти жучки закончились. Загляните в лавку или заберите подарок дня.`);
        if (r.hunger >= 94) throw new ye(`Паучок уже наелся. Можно поиграть или погладить его.`);
        if (r.prey) throw new ye(`В террариуме уже есть жучок. Дайте паучку поймать его.`);
        if (n - r.lastFeed < 5e3) throw new ye(`Дайте паучку доесть.`);
        r.inventory[t.food]--, r.lastFeed = n, r.sleepStarted = void 0, r.prey = {
            kind: t.food,
            ...preyPosition(r.species,t.x,t.y),
            created: n
        }, applyMoodEvent(r, `feed`, n), a = `Жучок в террариуме. Паучок начинает охоту!`
    } else if (t.action === `eat`) {
        if (!r.prey) throw new ye(`В террариуме нет жучка.`, 409);
        let e = _e[r.prey.kind];
        r.observations[r.species]++;
        r.stats.feeds++;
        r.hunger = Math.min(100, r.hunger + e.hunger), r.xp += e.growth, r.energy = Math.min(100, r.energy + 4), r.cleanliness = Math.max(15, r.cleanliness - 6), r.dewdrops += 8, r.prey = void 0;
        recordQuestProgress(r, `feed`, 1);
        let m = applyMoltFeeding(r, e.growth, n);
        let md = applyMoodEvent(r, `eat`, n, {nutrition: e.growth, molted: m.molted});
        applySilkBurst(r, 0.055, n);
        a = m.molted
            ? `Линька! Паучок сбросил старый панцирь и стал заметно крупнее (линька ${m.molts}/${m.maxMolts}).`
            : md.state === `joyful`
                ? `Поймал! Отличная охота — +8 росинок и прилив радости!`
                : `Поймал! Вкусно (+8 росинок). Паучок сытнее и ближе к новой линьке.`
    } else if (['species','biome','lighting'].includes(t.action)) {
        if(r.prey && t.action!=='lighting')throw new ye('Сначала дождитесь окончания охоты.');
        const options=t.action==='species'?species.map(s=>s.id):t.action==='biome'?biomes.map(b=>b.id):['day','night'];
        if(!options.includes(t.value))throw new ye('Такого варианта нет.');
        r[t.action]=t.value;
        if(t.action==='species')r.sleepStarted=undefined;
        a=t.action==='species'?'Новый вид, прежняя забота. Имя, рост и запас корма сохранены.':t.action==='biome'?'Новый биом готов. Можно осмотреться.':t.value==='night'?'Вечерний свет. Тише, лес засыпает.':'Снова утро в маленьком лесу.';
    } else if (t.action === `pet` || t.action === `play`) {
        if (r.sleepStarted = void 0, t.action === `play` && r.energy < 10) throw new ye(`Паучок устал. Пусть немного отдохнёт.`);
        t.action === `play` && (r.energy = Math.max(0, r.energy - 6)), n - r.lastCare >= 2e4 && (r.trust = Math.min(100, r.trust + (t.action === `pet` ? 4 : 2)), r.socialXp < 6 && (r.xp++, r.socialXp++), r.dewdrops += 3, r.lastCare = n);
        r.stats.cares++;
        recordQuestProgress(r, `care`, 1);
        let md = applyMoodEvent(r, t.action, n);
        a = t.action === `pet`
            ? (md.state === `joyful` ? `Паучок в восторге и активно играет лапками!` : `Паучку приятно. Настроение стало лучше.`)
            : (md.state === `joyful` ? `Отличный прыжок! Паучок светится от энергии.` : `Отличный прыжок! Паучок доволен.`)
    } else if (t.action === `mist`) {
        const gain = Math.min(34, 100 - r.hydration);
        r.hydration = Math.min(100, r.hydration + 34);
        r.lastMistAt = n;
        r.stats.mists++;
        r.dewdrops += gain > 5 ? 5 : 2;
        if (gain > 5) r.xp += 1;
        recordQuestProgress(r, `mist`, 1);
        applyMoodEvent(r, `pet`, n);
        a = gain > 5 ? `Мох освежён тонкой росой (+${Math.round(gain)}% влажности, +5 росинок).` : `В террариуме уже свежо и влажно.`;
    } else if (t.action === `clean`) {
        const wasDirty = r.cleanliness < 88;
        r.cleanliness = 100;
        r.lastCleanAt = n;
        r.stats.cleans++;
        r.dewdrops += wasDirty ? 7 : 2;
        if (wasDirty) { r.xp += 2; r.trust = Math.min(100, r.trust + 2); }
        recordQuestProgress(r, `clean`, 1);
        applyMoodEvent(r, `pet`, n);
        a = wasDirty ? `Террариум сияет чистотой! +7 росинок и довольный паучок.` : `В террариуме уже чисто — навели финальный блеск.`;
    } else if (t.action === `lamp`) {
        r.lampOn = typeof t.enabled === `boolean` ? t.enabled : !r.lampOn;
        a = r.lampOn ? `Лампа обогрева включена — паучок может погреться в тёплом луче.` : `Лампа обогрева выключена — прохладная лесная тень.`;
    } else if (t.action === `buy_bug`) {
        const kind = t.food;
        const offer = BUG_SHOP_PRICES[kind];
        if (!offer) throw new ye(`Такого корма нет в лавке.`);
        if (r.dewdrops < offer.cost) throw new ye(`Недостаточно росинок (нужно ${offer.cost}).`);
        r.dewdrops -= offer.cost;
        r.inventory[kind] = (r.inventory[kind] || 0) + offer.qty;
        a = `Куплено: ${_e[kind].short} ×${offer.qty} за ${offer.cost} росинок.`;
    } else if (t.action === `unlock_decor`) {
        const propId = t.prop;
        const cost = DECOR_SHOP_COSTS[propId];
        if (cost === void 0) throw new ye(`Этот декор не найден.`);
        if (!r.unlockedDecor.includes(propId)) {
            if (r.dewdrops < cost) throw new ye(`Нужно ${cost} росинок для открытия декора.`);
            r.dewdrops -= cost;
            r.unlockedDecor.push(propId);
        }
        r.decor = applyDecorPatch(r.decor, {prop: propId, enabled: true});
        r.stats.decorChanges++;
        a = `Новый декор открыт и размещён в террариуме!`;
    } else if (t.action === `unlock_morph`) {
        const morphId = t.morph;
        const cost = MORPH_SHOP_COSTS[morphId];
        if (cost === void 0) throw new ye(`Этот окрас не найден.`);
        if (!r.unlockedMorphs.includes(morphId)) {
            if (r.dewdrops < cost) throw new ye(`Нужно ${cost} росинок для этого окраса.`);
            r.dewdrops -= cost;
            r.unlockedMorphs.push(morphId);
        }
        r.decor = applyDecorPatch(r.decor, {morph: morphId});
        r.stats.decorChanges++;
        a = `Окрас паучка обновлён!`;
    } else if (t.action === `minigame_reward`) {
        const score = Math.max(0, Math.min(30, Math.round(Number(t.score) || 0)));
        const dewReward = 4 + score * 2;
        r.dewdrops += dewReward;
        r.xp += Math.min(8, 2 + Math.floor(score / 2));
        r.trust = Math.min(100, r.trust + Math.min(6, 1 + Math.floor(score / 2)));
        r.energy = Math.max(8, r.energy - 8);
        r.stats.minigames++;
        if (score > r.stats.bestMiniScore) r.stats.bestMiniScore = score;
        if (score >= 4) r.inventory.fly = (r.inventory.fly || 0) + 1;
        if (score >= 8) r.inventory.cricket = (r.inventory.cricket || 0) + 1;
        recordQuestProgress(r, `minigame`, 1);
        applyMoodEvent(r, `play`, n);
        a = score >= 4
            ? `Отличная игра! Поймано огоньков: ${score}. Награда: +${dewReward} росинок и бонусный жучок!`
            : `Хорошая разминка! Поймано огоньков: ${score}. +${dewReward} росинок.`;
    } else if (t.action === `claim_quest`) {
        const q = r.dailyQuests.find((x) => x.id === t.questId);
        if (!q) throw new ye(`Задание не найдено.`);
        if (q.claimed) throw new ye(`Награда уже получена.`, 409);
        if (q.progress < q.target) throw new ye(`Задание ещё не выполнено.`);
        q.claimed = true;
        r.dewdrops += q.rewardDew;
        if (q.rewardBug && Object.hasOwn(r.inventory, q.rewardBug)) {
            r.inventory[q.rewardBug]++;
        }
        r.xp += 3;
        a = `Задание «${q.title}» выполнено! +${q.rewardDew} росинок и +1 ${_e[q.rewardBug]?.short || `жучок`}.`;
    } else if (t.action === `decor`) {
        r.decor = applyDecorPatch(r.decor, t);
        r.stats.decorChanges++;
        a = t.shelter
            ? `Укрытие обновлено — паучок скоро осмотрит новую норку.`
            : t.substrate
                ? `Грунт в террариуме обновлён.`
                : t.frame
                    ? `Оправа террариума обновлена.`
                    : t.morph
                        ? `Окрас паучка обновлён.`
                        : `Оформление террариума обновлено.`;
    } else if (t.action === `sleep`) r.sleepStarted = r.sleepStarted || n, a = `Паучок идёт в укрытие. Тихий час восстанавливает силы.`;
    else if (t.action === `wake`) r.sleepStarted = void 0, applyMoodEvent(r, `wake`, n), a = `Паучок проснулся и снова готов исследовать лес.`;
    else if (t.action === `clear_web`) clearSilkWebs(r, n), a = `Углы террариума аккуратно очищены — скоро паучок сплетёт новые нити.`;
    else if (t.action === `rename`) {
        if (typeof t.name != `string`) throw new ye(`Введите имя паучка.`);
        let e = t.name.trim();
        if (e.length < 1 || e.length > 24 || /[\u0000-\u001f<>]/.test(e)) throw new ye(`Имя должно быть длиной от 1 до 24 символов.`);
        r.name = e, a = `Теперь паучка зовут ` + e + `.`
    } else throw new ye(`Неизвестное действие.`, 400);
    const unlocked = evaluateAchievements(r);
    if (unlocked.length) {
        a += ` ★ Достижение: «${unlocked[0].title}» (+${unlocked[0].rewardDew} росинок)!`;
    }
    return t.requestId && (r.recentActions = [...r.recentActions.slice(-19), t.requestId]), {
        pet: r,
        message: a,
        unlockedAchievements: unlocked
    }
}
var De = `spider-nook.pet.v1`;

function Oe() {
    let e = localStorage.getItem(De);
    if (!e) return null;
    let t;
    try {
        t = JSON.parse(e)
    } catch {
        throw Error(`Не удалось прочитать сохранение. Не очищайте данные браузера; сохранение можно восстановить из резервной копии.`)
    }
    if (!t || typeof t.name != `string` || !Number.isFinite(t.born) || !Number.isFinite(t.updated) || !t.inventory || !Array.isArray(t.recentActions)) throw Error(`Сохранение не удалось открыть. Данные оставлены на месте.`);
    if(!t.schemaVersion && !localStorage.getItem(De+'.backup-before-v17')) {
        try {localStorage.setItem(De+'.backup-before-v17',e);} catch {throw Error('Не удалось создать резервную копию сохранения. Освободите место в браузере.');}
    }
    return t
}

function ke(e) {
    try {
        localStorage.setItem(De, JSON.stringify(e))
    } catch {
        throw Error(`Браузер не даёт сохранить паучка. Разрешите хранение данных для этого сайта и попробуйте ещё раз.`)
    }
}
async function Ae() {
    try {
        let e = Date.now(),
            t = Ce(Oe() || Se(e, xe(Intl.DateTimeFormat().resolvedOptions().timeZone)), e);
        return ke(t), {
            pet: Te(t, e),
            message: ``
        }
    } catch (e) {
        throw e instanceof Error ? e : Error(`Не удалось открыть сохранение в браузере.`)
    }
}
async function je(e) {
    let t = Date.now(),
        n = Oe();
    if (!n) throw Error(`Сначала откройте террариум.`);
    let r = Ee(n, e, t);
    return ke(r.pet), {
        pet: Te(r.pet, t),
        message: r.message
    }
}

function Me(e) {
    if (typeof document > `u`) return e;
    let t = window.__TERRARIUM_BASE__ || new URL(`.`, document.baseURI).href;
    return new URL(e.replace(/^\/+/, ``), t).href
}
function saveSilkCorners(corners, strandsDelta = 0) {
    try {
        let raw = Oe();
        if (!raw) return null;
        let now = Date.now();
        let pet = Ce(raw, now);
        let changed = false;
        for (const id of CORNER_IDS) {
            const nextVal = Number(corners?.[id]);
            if (Number.isFinite(nextVal)) {
                const clamped = Math.max(0, Math.min(1, nextVal));
                if (clamped > pet.silkCorners[id] + 0.002) {
                    pet.silkCorners[id] = clamped;
                    changed = true;
                }
            }
        }
        if (strandsDelta > 0) {
            pet.silkStrands = Math.round((pet.silkStrands || 0) + strandsDelta);
            changed = true;
        }
        if (changed) {
            pet.lastSilkAt = now;
            ke(pet);
        }
        return Te(pet, now);
    } catch {
        return null;
    }
}
export {
    _e,
    ve,
    Se,
    Ce,
    Te,
    Ee,
    Ae,
    je,
    Me,
    De,
    Oe,
    ke,
    saveSilkCorners
};
