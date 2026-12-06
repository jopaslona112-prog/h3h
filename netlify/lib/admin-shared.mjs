import {createHash, createHmac, randomBytes, timingSafeEqual} from 'node:crypto';
import {BOT_TOKEN, CHAT_ID} from './bot-config.mjs';

export const ADMIN_COOKIE = 'h3h_admin_session';
const SESSION_SECONDS = 60 * 60 * 24 * 7;

export const json = (status, body, headers = {}) => new Response(JSON.stringify(body), {
  status,
  headers: {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    ...headers
  }
});

export function ownerConfig(env = process.env) {
  return {
    token: env.TELEGRAM_BOT_TOKEN || BOT_TOKEN,
    chat: env.TELEGRAM_CHAT_ID || CHAT_ID
  };
}

export function sameOrigin(request) {
  try {
    const origin = request.headers.get('origin');
    const fetchSite = request.headers.get('sec-fetch-site');
    return Boolean(origin && new URL(origin).origin === new URL(request.url).origin && (!fetchSite || fetchSite === 'same-origin'));
  } catch {
    return false;
  }
}

export async function readJson(request, maxBytes = 200_000) {
  const type = request.headers.get('content-type')?.split(';')[0].trim();
  if (type !== 'application/json') throw Object.assign(new Error('JSON_REQUIRED'), {status: 415});
  const reader = request.body?.getReader();
  if (!reader) throw Object.assign(new Error('BODY_REQUIRED'), {status: 400});
  let size = 0;
  const chunks = [];
  while (true) {
    const {done, value} = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > maxBytes) {
      await reader.cancel();
      throw Object.assign(new Error('TOO_LARGE'), {status: 413});
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  try {
    const value = JSON.parse(new TextDecoder().decode(bytes));
    if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error();
    return value;
  } catch {
    throw Object.assign(new Error('INVALID_JSON'), {status: 400});
  }
}

export const sha256 = value => createHash('sha256').update(String(value)).digest('hex');

function sessionSecret(env = process.env) {
  const {token, chat} = ownerConfig(env);
  return env.H3H_ADMIN_SESSION_SECRET || sha256(`H3H/ADMIN/V1:${token || ''}:${chat || ''}`);
}

function sign(payload, env) {
  return createHmac('sha256', sessionSecret(env)).update(payload).digest('base64url');
}

function equal(a, b) {
  const left = Buffer.from(String(a));
  const right = Buffer.from(String(b));
  return left.length === right.length && timingSafeEqual(left, right);
}

export function createSession(env = process.env, now = Date.now) {
  const payload = Buffer.from(JSON.stringify({v: 1, exp: now() + SESSION_SECONDS * 1000, nonce: randomBytes(12).toString('base64url')})).toString('base64url');
  return `${payload}.${sign(payload, env)}`;
}

export function isAdmin(request, env = process.env, now = Date.now) {
  const {token, chat} = ownerConfig(env);
  if (!token || !chat) return false;
  const cookie = request.headers.get('cookie') || '';
  const raw = cookie.split(';').map(part => part.trim()).find(part => part.startsWith(`${ADMIN_COOKIE}=`))?.slice(ADMIN_COOKIE.length + 1);
  if (!raw) return false;
  const [payload, signature, extra] = raw.split('.');
  if (!payload || !signature || extra || !equal(signature, sign(payload, env))) return false;
  try {
    const value = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    return value.v === 1 && Number.isFinite(value.exp) && value.exp > now();
  } catch {
    return false;
  }
}

export const sessionCookie = token => `${ADMIN_COOKIE}=${token}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${SESSION_SECONDS}`;
export const clearSessionCookie = () => `${ADMIN_COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0`;

export function errorResponse(error, log = console.error) {
  const status = Number.isInteger(error?.status) ? error.status : 500;
  if (status >= 500) log('H3H admin request failed', {errorType: error?.name || 'Error'});
  return json(status, {ok: false, error: status >= 500 ? 'SERVER_ERROR' : error.message});
}
