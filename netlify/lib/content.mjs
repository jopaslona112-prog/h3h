import {randomUUID} from 'node:crypto';
import {errorResponse, isAdmin, json, readJson, sameOrigin} from './admin-shared.mjs';

export const DEFAULT_CONTENT = Object.freeze({
  version: 1,
  updatedAt: null,
  hero: {
    eyebrow: 'НОЯБРЬ 2026 · ЭТО Я СЕЙЧАС',
    titleTop: 'Здесь я.',
    titleEmphasis: 'И мой космос.',
    description: 'Делаю игры и приложения, перевожу полезные инструменты и делюсь тем, что получается. А дома — Серёга и Феля.',
    handwritten: 'Можно просто побыть здесь.',
    twitchLabel: 'Зайти на Twitch',
    twitchUrl: 'https://www.twitch.tv/holy3holy'
  },
  now: {
    kicker: '01 / ЧЕМ ЖИВУ',
    title: 'В процессе.',
    description: 'Люблю разбираться, пробовать и делать что-то своё.'
  },
  cards: [
    {kicker: 'ИГРЫ И СТРИМЫ', title: 'Встретимся в чате.', text: 'League of Legends, CS2, Hunt. Играю, общаюсь и учусь чувствовать себя свободнее в эфире.', label: 'twitch.tv/holy3holy', url: 'https://www.twitch.tv/holy3holy'},
    {kicker: 'САЙТЫ И 3D', title: 'Покрутить идею.', text: 'Собрал просмотрщик 3D-моделей в браузере. Мне нравится превращать «а что, если» в штуки, которыми можно пользоваться.', label: 'Открыть 3D-просмотрщик', url: 'https://marvelous-lebkuchen-01de31.netlify.app'},
    {kicker: 'ЭКСПЕРИМЕНТЫ', title: 'Пробую новое.', text: 'Разбираюсь с ботами для стримов, экспериментирую с обработкой фото и собираю свой космос по кусочкам.', label: 'Пробую. Собираю. Переделываю.', url: ''}
  ],
  cats: {
    kicker: '02 / ДОМАШНЯЯ ОРБИТА',
    title: 'А дома —',
    emphasis: 'они.',
    description: 'Серёга и Феля. Самая тёплая часть этой страницы.'
  },
  letter: {
    kicker: '03 / ЧУТЬ БОЛЬШЕ ЛИЧНОГО',
    titleTop: 'Привет.',
    titleBottom: 'Рад, что ты здесь.',
    paragraphs: [
      'Раньше здесь были разные страницы. Теперь захотелось собрать всё в одном месте — то, что делаю, что мне интересно и что хочется сохранить.',
      'Сейчас в моей жизни есть стримы, игры, новые проекты и коты. Что-то получается, что-то приходится переделывать. Мне нравится, что можно продолжать пробовать.',
      'Можно посмотреть фотографии, сыграть ещё один раунд или оставить здесь мысль. Пусть превратится во что-нибудь красивое.'
    ],
    signature: 'Марат'
  },
  additions: {
    kicker: 'ДОБАВЛЕНО В ОРБИТУ',
    title: 'Новое здесь.',
    description: 'Файлы, заметки и вещи, которыми хочется поделиться.'
  },
  appearance: {accent:'#d5fa76', secondary:'#baa8ed', background:'#101111', radius:22},
  layout: {order:['now','additions','cats','letter'], hidden:[]},
  photos: {},
  entries: []
});

const text = (value, fallback = '', limit = 500) => typeof value === 'string' ? value.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').trim().slice(0, limit) : fallback;
// Migrate only known old household wording; preserve unrelated editor text.
export const withoutFormerCat = value => String(value || '')
  .replace(/Стримлю, играю, собираю сайты и пробую новые идеи\. А дома — (?:Буся и вся хвостатая компания|трое хвостатых: Серёга, Фелиция и Сонечка)\./gu, DEFAULT_CONTENT.hero.description)
  .replace(/Серёга, Фелиция и Сонечка/gu, 'Серёга и Феля')
  .replace(/Буся,?\s*(?:и\s+)?/gu, '')
  .replace(/Фелиция и (?:пушистая )?Сонечка/gu, 'Феля')
  .replace(/\s+и\s+вся хвостатая компания\.?/giu, ' — Серёга и Феля.')
  .replace(/\s{2,}/g, ' ').trim();
const url = value => {
  const clean = text(value, '', 1000);
  if (!clean) return '';
  try {
    const parsed = new URL(clean);
    return ['http:', 'https:', 'mailto:'].includes(parsed.protocol) ? parsed.href : '';
  } catch {
    return '';
  }
};
const section = (source, fallback, limits = {}) => Object.fromEntries(Object.keys(fallback).map(key => [key, text(source?.[key], fallback[key], limits[key] || 500)]));

export function normalizeContent(input, now = Date.now, uuid = randomUUID) {
  const hero = {...section(input?.hero, DEFAULT_CONTENT.hero, {eyebrow: 120, titleTop: 100, titleEmphasis: 120, description: 700, handwritten: 140, twitchLabel: 100, twitchUrl: 1000}), twitchUrl: url(input?.hero?.twitchUrl ?? DEFAULT_CONTENT.hero.twitchUrl)};
  hero.description = withoutFormerCat(hero.description);
  if(hero.eyebrow==='СЕНТЯБРЬ 2026 · ЭТО Я СЕЙЧАС')hero.eyebrow=DEFAULT_CONTENT.hero.eyebrow;
  const cats = section(input?.cats, DEFAULT_CONTENT.cats, {kicker: 100, title: 100, emphasis: 100, description: 400});
  cats.description = withoutFormerCat(cats.description);
  const cards = DEFAULT_CONTENT.cards.map((fallback, index) => {
    const source = Array.isArray(input?.cards) ? input.cards[index] : null;
    return {...section(source, fallback, {kicker: 80, title: 120, text: 700, label: 120, url: 1000}), url: url(source?.url ?? fallback.url)};
  });
  const entries = (Array.isArray(input?.entries) ? input.entries : []).slice(0, 60).map((entry, index) => {
    const type = ['text', 'link', 'image', 'file'].includes(entry?.type) ? entry.type : 'text';
    const rawId = text(entry?.id, '', 80);
    const mediaId = /^[a-zA-Z0-9-]{20,80}$/.test(entry?.mediaId || '') ? entry.mediaId : '';
    return {
      id: /^[a-zA-Z0-9_-]{8,80}$/.test(rawId) ? rawId : uuid(),
      type,
      layout: entry?.layout === 'wide' ? 'wide' : 'card',
      align: entry?.align === 'center' ? 'center' : 'left',
      tone: ['accent','muted'].includes(entry?.tone) ? entry.tone : 'default',
      title: text(entry?.title, `Материал ${index + 1}`, 160),
      text: text(entry?.text, '', 3000),
      label: text(entry?.label, type === 'file' ? 'Скачать файл' : 'Открыть', 120),
      url: url(entry?.url),
      mediaId,
      mediaName: text(entry?.mediaName, '', 180),
      mediaType: text(entry?.mediaType, '', 100),
      publishedAt: text(entry?.publishedAt, new Date(now()).toISOString(), 40),
      visible: entry?.visible !== false
    };
  });
  const colors = (value, fallback) => /^#[0-9a-f]{6}$/i.test(value || '') ? value : fallback;
  const allowedSections = ['now','additions','cats','letter'];
  const order = [...new Set([...(Array.isArray(input?.layout?.order) ? input.layout.order.filter(id => allowedSections.includes(id)) : []), ...allowedSections])];
  const photos = Object.fromEntries(['together','seryoga','girls'].filter(id => input?.photos?.[id]).map(id => { const photo = input.photos[id]; return [id, {mediaId: /^[a-zA-Z0-9-]{20,80}$/.test(photo.mediaId || '') ? photo.mediaId : '', title: text(photo.title, '', 120), label: text(photo.label, '', 120), alt: text(photo.alt, '', 180)}]; }));
  const paragraphs = DEFAULT_CONTENT.letter.paragraphs.map((fallback, index) => text(input?.letter?.paragraphs?.[index], fallback, 1600));
  return {
    version: 1,
    updatedAt: new Date(now()).toISOString(),
    hero,
    now: section(input?.now, DEFAULT_CONTENT.now, {kicker: 100, title: 120, description: 400}),
    cards,
    cats,
    letter: {...section(input?.letter, {...DEFAULT_CONTENT.letter, paragraphs: undefined}, {kicker: 100, titleTop: 100, titleBottom: 120, signature: 100}), paragraphs},
    additions: section(input?.additions, DEFAULT_CONTENT.additions, {kicker: 100, title: 140, description: 500}),
    appearance: {accent: colors(input?.appearance?.accent,'#d5fa76'), secondary: colors(input?.appearance?.secondary,'#baa8ed'), background: colors(input?.appearance?.background,'#101111'), radius: Number.isFinite(input?.appearance?.radius) ? Math.max(0,Math.min(36,Math.round(input.appearance.radius))) : 22},
    layout: {order, hidden: Array.isArray(input?.layout?.hidden) ? [...new Set(input.layout.hidden.filter(id => allowedSections.includes(id)))] : []},
    photos,
    entries
  };
}

const publicContent = content => ({...content, entries: content.entries.filter(entry => entry.visible)});

export function createContentHandler({getStore, env = process.env, now = Date.now, log = console.error} = {}) {
  if (typeof getStore !== 'function') throw new Error('getStore is required');
  return async request => {
    const adminView = new URL(request.url).searchParams.get('admin') === '1';
    try {
      const store = getStore({name: 'h3h-content', consistency: 'strong'});
      if (request.method === 'GET') {
        if (adminView && !isAdmin(request, env, now)) return json(401, {ok: false, error: 'AUTH'});
        const record = await store.getWithMetadata('site-content', {type: 'json', consistency: 'strong'});
        const content = record?.data ? normalizeContent(record.data, () => Date.parse(record.data.updatedAt) || now()) : normalizeContent(DEFAULT_CONTENT, now);
        return json(200, {ok: true, content: adminView ? content : publicContent(content)}, {'X-H3H-Revision': record?.etag || 'default'});
      }
      if (request.method !== 'PUT') return json(405, {ok: false, error: 'METHOD'}, {Allow: 'GET, PUT'});
      if (!sameOrigin(request)) return json(403, {ok: false, error: 'ORIGIN'});
      if (!isAdmin(request, env, now)) return json(401, {ok: false, error: 'AUTH'});
      const body = await readJson(request, 220_000);
      const content = normalizeContent(body.content, now);
      const current = await store.getWithMetadata('site-content', {type: 'json', consistency: 'strong'});
      const expected = request.headers.get('x-h3h-revision') || '';
      if (expected !== (current?.etag || 'default')) return json(409, {ok: false, error: 'VERSION_CONFLICT'});
      const result = await store.setJSON('site-content', content, current ? {onlyIfMatch: current.etag} : {onlyIfNew: true});
      if (!result.modified) return json(409, {ok: false, error: 'VERSION_CONFLICT'});
      return json(200, {ok: true, content}, {'X-H3H-Revision': result.etag});
    } catch (error) {
      if (request.method === 'GET' && !adminView) {
        log('H3H public content fallback', {errorType: error?.name || 'Error'});
        return json(200, {ok: true, content: publicContent(normalizeContent(DEFAULT_CONTENT, now)), fallback: true});
      }
      return errorResponse(error, log);
    }
  };
}
