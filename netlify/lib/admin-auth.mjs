import {randomInt, randomUUID} from 'node:crypto';
import {clearSessionCookie, createSession, errorResponse, isAdmin, json, ownerConfig, readJson, sameOrigin, sessionCookie, sha256} from './admin-shared.mjs';

const CODE_TTL = 10 * 60 * 1000;

export function createAdminAuth({getStore, send = fetch, env = process.env, now = Date.now, makeCode = () => String(randomInt(0, 1_000_000)).padStart(6, '0'), makeId = randomUUID, log = console.error} = {}) {
  if (typeof getStore !== 'function') throw new Error('getStore is required');
  return async (request, context = {}) => {
    const {token, chat} = ownerConfig(env);
    if (request.method === 'GET') return json(200, {ok: true, configured: Boolean(token && chat), authenticated: isAdmin(request, env, now)});
    if (request.method !== 'POST') return json(405, {ok: false, error: 'METHOD'}, {Allow: 'GET, POST'});
    if (!sameOrigin(request)) return json(403, {ok: false, error: 'ORIGIN'});
    try {
      const body = await readJson(request, 8_000);
      if (body.action === 'logout') return json(200, {ok: true}, {'Set-Cookie': clearSessionCookie()});
      if (!token || !chat) return json(503, {ok: false, error: 'NOT_CONFIGURED'});
      const store = getStore({name: 'h3h-admin-auth', consistency: 'strong'});
      const ipKey = sha256(context.ip || request.headers.get('user-agent') || 'unknown').slice(0, 32);

      if (body.action === 'request-code') {
        const time = now();
        const [globalRate, ipRate] = await Promise.all([
          store.get('rate/global', {type: 'json', consistency: 'strong'}),
          store.get(`rate/ip/${ipKey}`, {type: 'json', consistency: 'strong'})
        ]);
        if (globalRate?.last && time - globalRate.last < 45_000) return json(429, {ok: false, error: 'WAIT'}, {'Retry-After': '45'});
        const recent = ipRate && time - ipRate.started < 15 * 60 * 1000 ? ipRate : {started: time, count: 0};
        if (recent.count >= 4) return json(429, {ok: false, error: 'RATE_LIMIT'}, {'Retry-After': '900'});
        recent.count += 1;
        recent.last = time;
        await Promise.all([
          store.setJSON('rate/global', {last: time}),
          store.setJSON(`rate/ip/${ipKey}`, recent)
        ]);

        const code = makeCode();
        const nonce = makeId();
        await store.setJSON(`otp/${nonce}`, {hash: sha256(`${nonce}:${code}:${token}:${chat}`), expires: time + CODE_TTL, attempts: 0});
        const message = `🔐 H3H / вход в редактор\n\nКод: ${code}\nДействует 10 минут.\n\nЕсли ты не открывал редактор, просто не сообщай код никому.`;
        try {
          const response = await send(`https://api.telegram.org/bot${token}/sendMessage`, {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({chat_id: chat, text: message, link_preview_options: {is_disabled: true}}),
            signal: AbortSignal.timeout(10_000),
            redirect: 'error'
          });
          const result = await response.json();
          if (!response.ok || result.ok !== true) throw new Error('TELEGRAM_ERROR');
        } catch (error) {
          await store.delete(`otp/${nonce}`).catch(() => {});
          log('H3H admin code delivery failed', {errorType: error?.name || 'Error'});
          return json(502, {ok: false, error: 'DELIVERY_FAILED'});
        }
        return json(200, {ok: true, nonce, expiresIn: CODE_TTL / 1000});
      }

      if (body.action === 'verify-code') {
        const nonce = typeof body.nonce === 'string' ? body.nonce : '';
        const code = typeof body.code === 'string' ? body.code.trim() : '';
        if (!/^[a-zA-Z0-9-]{20,80}$/.test(nonce) || !/^\d{6}$/.test(code)) return json(400, {ok: false, error: 'CODE_INVALID'});
        const key = `otp/${nonce}`;
        const record = await store.get(key, {type: 'json', consistency: 'strong'});
        if (!record || record.expires < now() || record.attempts >= 5) {
          if (record) await store.delete(key).catch(() => {});
          return json(401, {ok: false, error: 'CODE_INVALID'});
        }
        const valid = record.hash === sha256(`${nonce}:${code}:${token}:${chat}`);
        if (!valid) {
          record.attempts += 1;
          if (record.attempts >= 5) await store.delete(key);
          else await store.setJSON(key, record);
          return json(401, {ok: false, error: 'CODE_INVALID'});
        }
        await store.delete(key);
        return json(200, {ok: true, authenticated: true}, {'Set-Cookie': sessionCookie(createSession(env, now))});
      }
      return json(400, {ok: false, error: 'ACTION'});
    } catch (error) {
      return errorResponse(error, log);
    }
  };
}
