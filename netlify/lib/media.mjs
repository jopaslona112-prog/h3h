import {randomUUID} from 'node:crypto';
import {errorResponse, isAdmin, json, readJson, sameOrigin} from './admin-shared.mjs';

export const MAX_MEDIA_BYTES = 4 * 1024 * 1024;
const ALLOWED = new Set([
  'image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif',
  'audio/mpeg', 'audio/ogg', 'audio/wav', 'audio/mp4',
  'video/mp4', 'video/webm',
  'application/pdf', 'application/zip', 'application/x-zip-compressed', 'application/json',
  'text/plain', 'model/gltf-binary', 'model/gltf+json', 'application/octet-stream'
]);
const clean = (value, limit = 180) => typeof value === 'string' ? value.replace(/[\r\n\u0000-\u001f]/g, '').trim().slice(0, limit) : '';
const validId = value => /^[a-zA-Z0-9-]{20,80}$/.test(value || '');
const mediaURL = id => `/media/${encodeURIComponent(id)}`;

export function createMediaHandler({getStore, env = process.env, now = Date.now, makeId = randomUUID, log = console.error} = {}) {
  if (typeof getStore !== 'function') throw new Error('getStore is required');
  return async request => {
    const target = new URL(request.url);
    const admin = target.searchParams.get('admin') === '1';
    const id = target.searchParams.get('id') || '';
    try {
      const store = getStore({name: 'h3h-media', consistency: 'strong'});
      if (request.method === 'GET' && !admin) {
        if (!validId(id)) return json(404, {ok: false, error: 'NOT_FOUND'});
        const record = await store.getWithMetadata(id, {type: 'arrayBuffer', consistency: 'strong'});
        if (!record) return json(404, {ok: false, error: 'NOT_FOUND'});
        const name = clean(record.metadata?.name) || 'file';
        const type = ALLOWED.has(record.metadata?.type) ? record.metadata.type : 'application/octet-stream';
        const inline = /^(image\/(jpeg|png|webp|gif|avif)|audio\/(mpeg|ogg|wav|mp4)|video\/(mp4|webm))$/.test(type);
        const ascii = name.replace(/[^\x20-\x7e]/g, '_').replace(/["\\]/g, '_');
        return new Response(record.data, {status: 200, headers: {
          'Content-Type': type,
          'Content-Length': String(record.metadata?.size || record.data.byteLength || ''),
          'Content-Disposition': `${inline ? 'inline' : 'attachment'}; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(name)}`,
          'Cache-Control': 'public, max-age=31536000, immutable',
          'X-Content-Type-Options': 'nosniff'
        }});
      }
      if (!admin) return json(405, {ok: false, error: 'METHOD'});
      if (!isAdmin(request, env, now)) return json(401, {ok: false, error: 'AUTH'});

      if (request.method === 'GET') {
        const {blobs} = await store.list();
        const records = await Promise.all(blobs.slice(0, 200).map(async blob => {
          const details = await store.getMetadata(blob.key, {consistency: 'strong'});
          return details ? {id: blob.key, url: mediaURL(blob.key), ...details.metadata} : null;
        }));
        return json(200, {ok: true, files: records.filter(Boolean).sort((a, b) => String(b.uploadedAt).localeCompare(String(a.uploadedAt)))});
      }
      if (!sameOrigin(request)) return json(403, {ok: false, error: 'ORIGIN'});
      if (request.method === 'POST') {
        const statedSize = Number(request.headers.get('content-length') || 0);
        if (statedSize > MAX_MEDIA_BYTES + 100_000) return json(413, {ok: false, error: 'FILE_TOO_LARGE'});
        const form = await request.formData();
        const file = form.get('file');
        if (!file || typeof file.arrayBuffer !== 'function') return json(400, {ok: false, error: 'FILE_REQUIRED'});
        if (!file.size || file.size > MAX_MEDIA_BYTES) return json(413, {ok: false, error: 'FILE_TOO_LARGE'});
        const type = clean(file.type, 100) || 'application/octet-stream';
        if (!ALLOWED.has(type)) return json(415, {ok: false, error: 'FILE_TYPE'});
        const name = clean(file.name) || 'file';
        const newId = makeId();
        const metadata = {name, type, size: file.size, uploadedAt: new Date(now()).toISOString()};
        await store.set(newId, file, {metadata, onlyIfNew: true});
        return json(201, {ok: true, file: {id: newId, url: mediaURL(newId), ...metadata}});
      }
      if (request.method === 'DELETE') {
        const body = await readJson(request, 4_000);
        if (!validId(body.id)) return json(400, {ok: false, error: 'FILE_ID'});
        await store.delete(body.id);
        return json(200, {ok: true});
      }
      return json(405, {ok: false, error: 'METHOD'}, {Allow: 'GET, POST, DELETE'});
    } catch (error) {
      return errorResponse(error, log);
    }
  };
}
