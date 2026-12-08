import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import worker, { type KV } from '../worker/index.js';
import { computeStats } from '../src/stats.js';
import { importSessions } from '../src/parsers/manual.js';
import { renderCards } from '../src/card.js';

test('Worker publish → OG page → PNG → token deletion; TTL, schema, rate limit', async () => {
  const entries = new Map<string, string>(), ttls = new Map<string, number>();
  const kv: KV = {
    async get(k) { return entries.get(k) ?? null; },
    async put(k, v, opts) { entries.set(k, v); ttls.set(k, opts!.expirationTtl); },
    async delete(k) { entries.delete(k); },
  };
  const env = { WRAPPED: kv };
  const call = (route: string, init?: RequestInit) => worker.fetch(new Request(`https://wrapped.test${route}`, init), env);
  const stats = computeStats(await importSessions('test/fixtures/demo.json'), 2026);
  const cards = await renderCards(stats), png = cards.wide;
  const payload = { stats, cardPng: png.toString('base64'), squarePng: cards.square.toString('base64'), storyPng: cards.story.toString('base64') };
  const body = JSON.stringify(payload);
  const post = () => call('/api/publish', { method: 'POST', headers: { 'content-type': 'application/json' }, body });
  const response = await post(); assert.equal(response.status, 201);
  const { url, deleteToken } = await response.json() as { url: string; deleteToken: string };
  const route = new URL(url).pathname;
  assert.match(route, /^\/u\/[a-z2-7]{10}$/);
  const page = await (await call(route)).text();
  assert.match(page, /property="og:image" content="https:\/\/wrapped.test\/u\/[a-z2-7]{10}\/card.png"/);
  assert.match(page, /twitter:card" content="summary_large_image/);
  assert.match(page, /made by IL Co/); assert.match(page, /handoff layer for AI agents/); assert.doesNotMatch(page, /private-orbit|fictional/);
  const card = await call(`${route}/card.png`);
  assert.equal(card.headers.get('content-type'), 'image/png'); assert.deepEqual(Buffer.from(await card.arrayBuffer()), png);
  for (const size of ['square', 'story'] as const) {
    const asset = await call(`${route}/card-${size}.png`);
    assert.equal(asset.headers.get('content-type'), 'image/png');
    assert.deepEqual(Buffer.from(await asset.arrayBuffer()), cards[size]);
    assert.match(asset.headers.get('content-disposition')!, new RegExp(`agentwrapped-2026-${size}.png`));
  }
  assert.ok([...ttls.values()].includes(365 * 86400));
  assert.ok(![...entries.values()].some(value => value.includes(deleteToken)));
  const denied = await call(`/api${route}`, { method: 'DELETE', headers: { authorization: 'Bearer wrong' } }); assert.equal(denied.status, 403);
  const deleted = await call(`/api${route}`, { method: 'DELETE', headers: { authorization: `Bearer ${deleteToken}` } }); assert.equal(deleted.status, 200);
  assert.equal((await call(route)).status, 404); assert.equal((await call(`${route}/card.png`)).status, 404);
  assert.equal((await call(`${route}/card-square.png`)).status, 404);
  assert.equal((await call(`${route}/card-story.png`)).status, 404);
  const invalid = await call('/api/publish', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ stats, cardPng: png.toString('base64'), raw: 'no' }) }); assert.equal(invalid.status, 400);
  const oversize = await call('/api/publish', { method: 'POST', headers: { 'content-type': 'application/json' }, body: ' '.repeat(614401) }); assert.equal(oversize.status, 413);
  for (let i = 0; i < 4; i++) assert.equal((await post()).status, 201);
  assert.equal((await post()).status, 429);
  assert.match(await (await call('/')).text(), /npx agentwrapped-cli/);
});

test('Landing page head carries a description and link preview tags with an absolute image', async () => {
  const page = await (await worker.fetch(new Request('https://wrapped.test/'), { WRAPPED: {} as KV })).text();
  const head = page.slice(0, page.indexOf('<style>'));
  assert.match(head, /<meta name="description" content="[^"]{50,200}">/);
  for (const property of ['og:title', 'og:description', 'og:type']) assert.match(head, new RegExp(`<meta property="${property}" content="[^"]+">`));
  assert.match(head, /<meta property="og:url" content="https:\/\/wrapped\.test\/">/);
  assert.match(head, /<meta property="og:image" content="https:\/\/wrapped\.test\/preview\.png">/);
  assert.match(head, /<meta name="twitter:card" content="summary_large_image">/);
  assert.match(head, /<meta name="twitter:image" content="https:\/\/wrapped\.test\/preview\.png">/);
});

test('landing links to a download of the same raw JSON shown in the copyable sample', async () => {
  const env = { WRAPPED: { get: async () => null } as unknown as KV };
  const page = await (await worker.fetch(new Request('https://wrapped.test/'), env)).text();
  assert.match(page, /No agent logs handy\? Try the sample/);
  assert.match(page, /<strong>Fake sample data\.<\/strong>/);
  assert.match(page, /Every name, project, and session is invented\. Download it or copy it into a file named <code>sample-sessions\.json<\/code> before running/);
  assert.match(page, /<a href="\/sample-sessions\.json" download="sample-sessions\.json">Download sample\.json<\/a>/);
  assert.match(page, /id="copy-sample" type="button" hidden/);
  assert.match(page, /querySelector\('#copy-sample'\)/);
  assert.match(page, /npx agentwrapped-cli --import sample-sessions\.json --no-publish/);
  assert.match(page, /Illustrative stats, not your usage/);
  const sample = await readFile('sample-sessions.json', 'utf8');
  assert.ok(page.includes(`<code id="sample-json">${sample}</code>`));
  assert.equal(await readFile('test/fixtures/demo.json', 'utf8'), sample);
  assert.ok((await readFile('README.md', 'utf8')).includes(`### Try it on fake data (no logs needed)`));
  assert.match(await readFile('README.md', 'utf8'), /\[Download `sample-sessions\.json`\]\(https:\/\/agentwrapped\.ilconcetto\.org\/sample-sessions\.json\)[^\n]*\n\n```sh\nnpx agentwrapped-cli --import sample-sessions\.json --no-publish/);
  const response = await worker.fetch(new Request('https://wrapped.test/sample-sessions.json'), env);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('content-type'), 'application/json; charset=utf-8');
  assert.match(response.headers.get('content-disposition')!, /attachment; filename="sample-sessions\.json"/);
  assert.equal(await response.text(), sample);
});

test('Pages forbid proxy rewriting, so Cloudflare cannot inject its analytics beacon, and a favicon ships with the static files', async () => {
  const env = { WRAPPED: { get: async () => null } as unknown as KV };
  for (const route of ['/', '/u/abcdefghij']) assert.match((await worker.fetch(new Request(`https://wrapped.test${route}`), env)).headers.get('cache-control')!, /\bno-transform\b/);
  const icon = await readFile(new URL('../worker/public/favicon.ico', import.meta.url));
  assert.deepEqual([...icon.subarray(0, 4)], [0, 0, 1, 0]);
});
