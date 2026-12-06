import {BOT_TOKEN, CHAT_ID} from './bot-config.mjs';

const clean = (value, limit = 160) => typeof value === 'string' ? value.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').slice(0, limit) : '';
const json = (status, body, extra = {}) => new Response(JSON.stringify(body), {status, headers: {'Content-Type':'application/json; charset=utf-8', 'Cache-Control':'no-store', 'X-Content-Type-Options':'nosniff', ...extra}});
export function visitorDetails(request, context, data) {
  const ua = clean(request.headers.get('user-agent'), 420);
  const device = /iPad|Tablet/i.test(ua) || /Android/i.test(ua) && !/Mobile/i.test(ua) ? 'Планшет' : /Mobile|iPhone|Android/i.test(ua) ? 'Телефон' : 'Компьютер / другое';
  const os = /Android/i.test(ua) ? 'Android' : /iPhone|iPad|iPod/i.test(ua) ? 'iOS / iPadOS' : /Windows/i.test(ua) ? 'Windows' : /Mac OS/i.test(ua) ? 'macOS' : /Linux/i.test(ua) ? 'Linux' : 'Не определена';
  const browser = /Edg/i.test(ua) ? 'Edge' : /OPR|Opera/i.test(ua) ? 'Opera' : /Firefox|FxiOS/i.test(ua) ? 'Firefox' : /Chrome|CriOS/i.test(ua) ? 'Chrome / Chromium' : /Safari/i.test(ua) ? 'Safari' : 'Не определён';
  let ref = 'Прямой переход';
  try { const u = new URL(data.referrer); if (['http:', 'https:'].includes(u.protocol)) ref = u.origin; } catch {}
  const country = clean(context.geo?.country?.name || context.geo?.country?.code) || 'Не определена';
  return [`Время: ${new Date().toLocaleString('ru-RU', {timeZone:'Europe/Moscow'})} МСК`, `Страна по IP: ${country}`, `IP: ${clean(context.ip, 64) || 'Не предоставлен'}`, `Устройство: ${device}`, `ОС: ${os}`, `Браузер: ${browser}`, `Язык: ${clean(data.language, 50) || 'Не предоставлен'}`, `Экран / окно: ${clean(data.screen, 30) || '—'} / ${clean(data.viewport, 30) || '—'}`, `Источник: ${ref}`, `User-Agent: ${ua || 'Не предоставлен'}`].join('\n');
}

export function createNotify({send = fetch, now = Date.now, env = process.env, log = console.error} = {}) {
  const recent = new Map(), budget = new Map();
  return async (request, context = {}, kind = 'visit') => {
    const token = env.TELEGRAM_BOT_TOKEN || BOT_TOKEN, chat = env.TELEGRAM_CHAT_ID || CHAT_ID;
    if (kind === 'health') return request.method === 'GET' ? json(200, {ok: true, version:'H3H v6', configured:!!(token && chat), admin:!!(token && chat), delivery:'not_tested_by_health'}) : json(405, {ok:false, error:'METHOD'}, {Allow:'GET'});
    if (request.headers.get('origin') !== new URL(request.url).origin) return json(403, {ok:false, error:'ORIGIN'});
    if (request.method === 'OPTIONS') return new Response(null, {status:204, headers:{'Access-Control-Allow-Origin':new URL(request.url).origin, 'Access-Control-Allow-Methods':'POST', 'Access-Control-Allow-Headers':'Content-Type'}});
    if (request.method !== 'POST') return json(405, {ok:false, error:'METHOD'}, {Allow:'POST, OPTIONS'});
    if (request.headers.get('content-type')?.split(';')[0].trim() !== 'application/json') return json(415, {ok:false, error:'JSON_REQUIRED'});
    const fetchSite = request.headers.get('sec-fetch-site');
    if (fetchSite && fetchSite !== 'same-origin') return json(403, {ok:false, error:'ORIGIN'});
    if (!token || !chat) return json(503, {ok:false, error:'NOT_CONFIGURED'});
    let data;
    try {
      const reader = request.body?.getReader(); let size = 0; const chunks = [];
      if (!reader) return json(400, {ok:false, error:'BODY'});
      while (true) { const {done, value} = await reader.read(); if (done) break; size += value.byteLength; if (size > 16000) { await reader.cancel(); return json(413, {ok:false, error:'TOO_LARGE'}); } chunks.push(value); }
      const bytes = new Uint8Array(size); let offset = 0; for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length; }
      data = JSON.parse(new TextDecoder().decode(bytes));
      if (!data || typeof data !== 'object' || Array.isArray(data)) throw Error();
    } catch { return json(400, {ok:false, error:'INVALID_JSON'}); }
    const letter = typeof data.text === 'string' ? data.text.trim() : '';
    if (kind === 'letter' && (!letter || letter.length > 2000 || data.consent !== true)) return json(400, {ok:false, error:'LETTER_INVALID'});
    if (data.website) return json(400, {ok:false, error:'SPAM'});
    const id = clean(data.requestId, 80);
    if (!/^[a-zA-Z0-9_-]{12,80}$/.test(id)) return json(400, {ok:false, error:'REQUEST_ID'});
    const time = now(), key = `${kind}:${context.ip || 'unknown'}:${id}`;
    for (const [k, value] of recent) if (time - value.time > 600000) recent.delete(k);
    for (const [k, value] of budget) if (time - value.time > 60000) budget.delete(k);
    if (recent.has(key)) { const prior=recent.get(key); if(prior.letter!==letter) return json(409,{ok:false,error:'REQUEST_ID_REUSED'}); return (await prior.promise).clone(); }
    const ip = `${kind}:${context.ip || 'unknown'}`;
    const b = budget.get(ip) || {time, count:0};
    if (++b.count > (kind === 'letter' ? 4 : 8) || recent.size > 2000 || budget.size > 2000) return json(429, {ok:false, error:'RATE_LIMIT'}, {'Retry-After':'60'});
    budget.set(ip, b);
    const task = (async () => {
      const text = `${kind === 'letter' ? '💌 H3H / Cosmic Letter\n\n' + letter + '\n\n———\n' : '✳ H3H / Посещение сайта\n'}${visitorDetails(request, context, data)}\n\nТехнический журнал: IP и страна не определяют личность; VPN может менять страну.`;
      try {
        const response = await send(`https://api.telegram.org/bot${token}/sendMessage`, {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({chat_id:chat, text, link_preview_options:{is_disabled:true}}), signal:AbortSignal.timeout(10000), redirect:'error'});
        const result = await response.json();
        if (!response.ok || result.ok !== true) {
          log('H3H Telegram delivery failed', {kind, requestId:id, httpStatus:response.status, code:result.error_code});
          recent.delete(key);
          return json(502, {ok:false, error:'TELEGRAM_ERROR', requestId:id});
        }
        return json(200, {ok:true, delivered:true, requestId:id});
      } catch (error) {
        log('H3H Telegram request failed', {kind, requestId:id, errorType:error?.name || 'Error'});
        recent.delete(key);
        return json(502, {ok:false, error:'DELIVERY_UNCONFIRMED', requestId:id});
      }
    })();
    recent.set(key, {time, letter, promise:task});
    const result = await task;
    if (!result.ok) recent.delete(key);
    return result.clone();
  };
}

export const notify = createNotify();
