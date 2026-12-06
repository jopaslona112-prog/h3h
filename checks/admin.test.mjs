import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createAdminAuth} from '../netlify/lib/admin-auth.mjs';
import {createSession} from '../netlify/lib/admin-shared.mjs';
import {createContentHandler, DEFAULT_CONTENT} from '../netlify/lib/content.mjs';
import {createMediaHandler, MAX_MEDIA_BYTES} from '../netlify/lib/media.mjs';

class MemoryStore {
  constructor() { this.values = new Map(); this.counter = 0; }
  clone(value) { return value && typeof value === 'object' && !(value instanceof Blob) ? structuredClone(value) : value; }
  async get(key, options = {}) {
    const item = this.values.get(key); if (!item) return null;
    if (options.type === 'json') return this.clone(item.value);
    if (options.type === 'arrayBuffer') return item.value instanceof Blob ? item.value.arrayBuffer() : new TextEncoder().encode(String(item.value)).buffer;
    return item.value;
  }
  async getWithMetadata(key, options = {}) {
    const item = this.values.get(key); if (!item) return null;
    let data = this.clone(item.value);
    if (options.type === 'arrayBuffer') data = item.value instanceof Blob ? await item.value.arrayBuffer() : new TextEncoder().encode(String(item.value)).buffer;
    return {data, metadata: this.clone(item.metadata || {}), etag: item.etag};
  }
  async getMetadata(key) { const item = this.values.get(key); return item ? {metadata: this.clone(item.metadata || {}), etag: item.etag} : null; }
  async setJSON(key, value, options = {}) { return this.write(key, this.clone(value), options); }
  async set(key, value, options = {}) { return this.write(key, value, options, options.metadata); }
  write(key, value, options = {}, metadata = {}) {
    const current = this.values.get(key);
    if (options.onlyIfNew && current) return {modified: false};
    if (options.onlyIfMatch && current?.etag !== options.onlyIfMatch) return {modified: false};
    const etag = `"memory-${++this.counter}"`; this.values.set(key, {value, metadata, etag}); return {modified: true, etag};
  }
  async delete(key) { this.values.delete(key); }
  async list() { return {blobs: [...this.values].filter(([key]) => !key.startsWith('rate/') && !key.startsWith('otp/')).map(([key, value]) => ({key, etag: value.etag})), directories: []}; }
}

const stores = new Map();
const getStore = input => { const name = typeof input === 'string' ? input : input.name; if (!stores.has(name)) stores.set(name, new MemoryStore()); return stores.get(name); };
const env = {TELEGRAM_BOT_TOKEN: 'TEST_ADMIN_TOKEN', TELEGRAM_CHAT_ID: 'TEST_ADMIN_CHAT', H3H_ADMIN_SESSION_SECRET: 'TEST_SESSION_SECRET_32_CHARACTERS'};
let clock = Date.parse('2026-09-10T18:00:00Z');
const now = () => clock;
const origin = 'https://h3h-test.netlify.app';
const jsonRequest = (path, body, cookie = '', method = 'POST') => new Request(origin + path, {method, headers: {origin, 'sec-fetch-site': 'same-origin', 'content-type': 'application/json', ...(cookie ? {cookie} : {})}, body: JSON.stringify(body)});

let delivered = '';
const auth = createAdminAuth({getStore, env, now, makeCode: () => '246810', makeId: () => '00000000-0000-4000-8000-000000000000', send: async (_url, options) => { delivered = JSON.parse(options.body).text; return new Response('{"ok":true}', {status: 200}); }});
let response = await auth(new Request(origin + '/api/admin/auth'), {});
assert.deepEqual(await response.json(), {ok: true, configured: true, authenticated: false});
response = await auth(jsonRequest('/api/admin/auth', {action: 'request-code'}), {ip: '192.0.2.15'});
assert.equal(response.status, 200); const challenge = await response.json(); assert.match(delivered, /246810/); assert.ok(challenge.nonce);
response = await auth(jsonRequest('/api/admin/auth', {action: 'verify-code', nonce: challenge.nonce, code: '111111'}), {ip: '192.0.2.15'}); assert.equal(response.status, 401);
response = await auth(jsonRequest('/api/admin/auth', {action: 'verify-code', nonce: challenge.nonce, code: '246810'}), {ip: '192.0.2.15'}); assert.equal(response.status, 200);
const cookie = response.headers.get('set-cookie').split(';')[0]; assert.match(cookie, /^h3h_admin_session=/);
response = await auth(new Request(origin + '/api/admin/auth', {headers: {cookie}}), {}); assert.equal((await response.json()).authenticated, true);
response = await auth(new Request(origin + '/api/admin/auth', {method: 'POST', headers: {origin: 'https://evil.test', 'content-type': 'application/json'}, body: '{"action":"logout"}'}), {}); assert.equal(response.status, 403);

const content = createContentHandler({getStore, env, now});
response = await content(new Request(origin + '/api/content')); let body = await response.json(); assert.equal(body.content.hero.titleTop, DEFAULT_CONTENT.hero.titleTop); assert.equal(body.content.entries.length, 0);
const adminCookie = `h3h_admin_session=${createSession(env, now)}`;
const changed = structuredClone(DEFAULT_CONTENT);
changed.hero.titleTop = 'Новый заголовок';
changed.appearance.accent = '#9876ab';
changed.layout.order = ['cats','letter','now','additions']; changed.layout.hidden = ['letter'];
changed.photos = {together:{mediaId:'11111111-1111-4111-8111-111111111111',title:'Мы вместе'}};
changed.hero.twitchUrl = 'javascript:alert(1)';
changed.entries = [
  {id: 'visible-entry-001', type: 'text', title: 'Видимая запись', text: '<script>не выполнится</script>', visible: true},
  {id: 'hidden-entry-0001', type: 'text', title: 'Черновик', text: 'Скрытый текст', visible: false}
];
response = await content(new Request(origin + '/api/content?admin=1', {method: 'PUT', headers: {origin, cookie: adminCookie, 'sec-fetch-site': 'same-origin', 'content-type': 'application/json', 'x-h3h-revision': 'default'}, body: JSON.stringify({content: changed})})); assert.equal(response.status, 200); const revision = response.headers.get('x-h3h-revision'); body = await response.json(); assert.equal(body.content.hero.twitchUrl, ''); assert.ok(revision);
response = await content(new Request(origin + '/api/content')); body = await response.json(); assert.equal(body.content.hero.titleTop, 'Новый заголовок'); assert.equal(body.content.entries.length, 1);assert.equal(body.content.appearance.accent,'#9876ab');assert.deepEqual(body.content.layout.hidden,['letter']);assert.equal(body.content.layout.order[0],'cats');assert.equal(body.content.photos.together.title,'Мы вместе'); assert.equal(body.content.entries[0].text, '<script>не выполнится</script>');
response = await content(new Request(origin + '/api/content?admin=1', {headers: {cookie: adminCookie}})); body = await response.json(); assert.equal(body.content.entries.length, 2);
response = await content(new Request(origin + '/api/content?admin=1', {method: 'PUT', headers: {origin, cookie: adminCookie, 'content-type': 'application/json', 'x-h3h-revision': 'stale'}, body: JSON.stringify({content: changed})})); assert.equal(response.status, 409);

const media = createMediaHandler({getStore, env, now, makeId: () => '11111111-1111-4111-8111-111111111111'});
const form = new FormData(); form.append('file', new Blob(['hello'], {type: 'text/plain'}), 'hello.txt');
response = await media(new Request(origin + '/api/admin/media?admin=1', {method: 'POST', headers: {origin, cookie: adminCookie, 'sec-fetch-site': 'same-origin'}, body: form})); assert.equal(response.status, 201); const uploaded = (await response.json()).file; assert.equal(uploaded.name, 'hello.txt');
response = await media(new Request(origin + '/api/admin/media?admin=1', {headers: {cookie: adminCookie}})); body = await response.json(); assert.equal(body.files.length, 1);
response = await media(new Request(origin + `/media/${uploaded.id}?id=${uploaded.id}`)); assert.equal(response.status, 200); assert.equal(await response.text(), 'hello'); assert.match(response.headers.get('content-disposition'), /attachment/);
response = await media(jsonRequest('/api/admin/media?admin=1', {id: uploaded.id}, adminCookie, 'DELETE')); assert.equal(response.status, 200);
assert.equal((await media(new Request(origin + `/media/${uploaded.id}?id=${uploaded.id}`))).status, 404);
assert.equal(MAX_MEDIA_BYTES, 4 * 1024 * 1024);

const html = await readFile(new URL('../public/index.html', import.meta.url), 'utf8');
assert.ok(html.includes('/admin') === false, 'Admin route must not be advertised on the public page');
assert.ok(!html.includes('техническими данными посещения'));
assert.ok(!html.includes('В журнале — IP'));
assert.ok(html.includes('id="additions"'));
console.log('PASS: Telegram one-time-code login, signed session, content revisions, hidden drafts, safe URLs, media upload/list/read/delete and public disclosure removal.');

// Existing persisted CMS wording must not restore the former household.
const {normalizeContent}=await import('../netlify/lib/content.mjs');
const migrated=normalizeContent({hero:{description:'Стримлю, играю, собираю сайты и пробую новые идеи. А дома — трое хвостатых: Серёга, Фелиция и Сонечка.',eyebrow:'СЕНТЯБРЬ 2026 · ЭТО Я СЕЙЧАС'},cats:{description:'Серёга, Фелиция и Сонечка. Самая тёплая часть этой страницы.'}});
assert.equal(migrated.hero.description,DEFAULT_CONTENT.hero.description);
assert.equal(migrated.cats.description,DEFAULT_CONTENT.cats.description);
assert.equal(migrated.hero.eyebrow,DEFAULT_CONTENT.hero.eyebrow);
assert.equal(normalizeContent({hero:{description:'Мой собственный текст.'}}).hero.description,'Мой собственный текст.');
