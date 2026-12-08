import { MAX_BODY_BYTES, validPayload, type PublishPayload } from '../src/schema.js';
import { landingPage, publishedPage, securityHeaders } from '../src/pages.js';
import { SAMPLE_SESSIONS_JSON } from '../src/sample-json.js';

export interface KV {
  get(key: string): Promise<string | null>;
  put(key: string, value: string, options?: { expirationTtl: number }): Promise<void>;
  delete(key: string): Promise<void>;
}
export interface Env { WRAPPED: KV }
interface Stored extends PublishPayload { deleteHash: string }
const YEAR_TTL = 365 * 86400;
const json = (value: unknown, status = 200) => new Response(JSON.stringify(value), { status, headers: { ...securityHeaders, 'content-type': 'application/json' } });
async function hash(value: string): Promise<string> { return [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value)))].map(n => n.toString(16).padStart(2, '0')).join(''); }
function randomId(): string { return [...crypto.getRandomValues(new Uint8Array(10))].map(n => 'abcdefghijklmnopqrstuvwxyz234567'[n % 32]).join(''); }
async function boundedJSON(request: Request): Promise<unknown> {
  if (Number(request.headers.get('content-length') ?? 0) > MAX_BODY_BYTES) throw new Error('large');
  const reader = request.body?.getReader();
  if (!reader) throw new Error('invalid');
  const chunks: Uint8Array[] = []; let length = 0;
  try {
    for (;;) { const { value, done } = await reader.read(); if (done) break; length += value.length; if (length > MAX_BODY_BYTES) { await reader.cancel(); throw new Error('large'); } chunks.push(value); }
  } finally { reader.releaseLock(); }
  const bytes = new Uint8Array(length); let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length; }
  return JSON.parse(new TextDecoder().decode(bytes));
}
export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url), pathname = url.pathname;
    if (request.method === 'GET' && pathname === '/') return landingPage(url.origin);
    if (request.method === 'GET' && pathname === '/sample-sessions.json') return new Response(SAMPLE_SESSIONS_JSON, { headers: { ...securityHeaders, 'content-type': 'application/json; charset=utf-8', 'content-disposition': 'attachment; filename="sample-sessions.json"' } });
    if (request.method === 'POST' && pathname === '/api/publish') {
      if (!request.headers.get('content-type')?.startsWith('application/json')) return json({ error: 'Expected JSON' }, 415);
      let payload: unknown;
      try { payload = await boundedJSON(request); } catch (error) { return json({ error: error instanceof Error && error.message === 'large' ? 'Body exceeds 600 KB' : 'Invalid JSON' }, error instanceof Error && error.message === 'large' ? 413 : 400); }
      if (!validPayload(payload)) return json({ error: 'Unknown fields or invalid stats/card' }, 400);
      // Best-effort KV limit, not atomic abuse prevention. Never store raw IPs.
      const rateKey = `rate:${await hash(request.headers.get('cf-connecting-ip') ?? 'local')}:${Math.floor(Date.now() / 3600000)}`;
      const count = Number(await env.WRAPPED.get(rateKey) ?? 0);
      if (count >= 5) return json({ error: 'Try again next hour' }, 429);
      await env.WRAPPED.put(rateKey, String(count + 1), { expirationTtl: 3600 });
      let id = randomId();
      for (let attempts = 0; await env.WRAPPED.get(`page:${id}`); attempts++) { if (attempts >= 5) return json({ error: 'Try again' }, 503); id = randomId(); }
      const deleteToken = `${crypto.randomUUID()}${crypto.randomUUID()}`.replaceAll('-', '');
      await env.WRAPPED.put(`page:${id}`, JSON.stringify({ ...payload, deleteHash: await hash(deleteToken) }), { expirationTtl: YEAR_TTL });
      return json({ url: `${url.origin}/u/${id}`, deleteToken }, 201);
    }
    const match = /^\/(u|api\/u)\/([a-z2-7]{10})(\/card(?:-(square|story))?\.png)?$/.exec(pathname);
    if (!match) return json({ error: 'Not found' }, 404);
    const id = match[2]!, isApi = match[1] === 'api/u', card = Boolean(match[3]);
    if ((isApi && (request.method !== 'DELETE' || card)) || (!isApi && request.method !== 'GET')) return json({ error: 'Not found' }, 404);
    const data = await env.WRAPPED.get(`page:${id}`);
    if (!data) return json({ error: 'Not found' }, 404);
    const stored = JSON.parse(data) as Stored;
    if (isApi) {
      const token = request.headers.get('authorization')?.replace(/^Bearer /, '') ?? '';
      if (!/^[a-f0-9]{64}$/.test(token) || await hash(token) !== stored.deleteHash) return json({ error: 'Invalid delete token' }, 403);
      await env.WRAPPED.delete(`page:${id}`);
      return json({ deleted: true });
    }
    if (card) {
      const png = match[4] === 'square' ? stored.squarePng : match[4] === 'story' ? stored.storyPng : stored.cardPng;
      if (!png) return json({ error: 'Not found' }, 404);
      return new Response(Uint8Array.from(atob(png), c => c.charCodeAt(0)), { headers: { ...securityHeaders, 'content-type': 'image/png', 'content-disposition': `inline; filename="agentwrapped-${stored.stats.year}${match[4] ? `-${match[4]}` : ''}.png"` } });
    }
    return publishedPage(stored.stats, id, url.origin);
  },
};
