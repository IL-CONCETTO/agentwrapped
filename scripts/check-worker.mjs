// Against the real `wrangler dev --local --port 8787` runtime, not a mocked KV.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const origin = 'http://127.0.0.1:8787';
const stats = JSON.parse(await readFile(new URL('../agentwrapped-2026.json', import.meta.url)));
const card = await readFile(new URL('../agentwrapped-2026.png', import.meta.url));
const square = await readFile(new URL('../agentwrapped-2026-square.png', import.meta.url));
const story = await readFile(new URL('../agentwrapped-2026-story.png', import.meta.url));
const body = JSON.stringify({ stats, cardPng: card.toString('base64'), squarePng: square.toString('base64'), storyPng: story.toString('base64') });
const published = await fetch(`${origin}/api/publish`, { method: 'POST', headers: { 'content-type': 'application/json', 'cf-connecting-ip': '192.0.2.1' }, body });
assert.equal(published.status, 201);
const { url, deleteToken } = await published.json();
const page = await fetch(url); assert.equal(page.status, 200);
const html = await page.text();
assert.ok(html.includes(`property="og:image" content="${url}/card.png"`));
assert.ok(html.includes('summary_large_image')); assert.ok(html.includes('made by IL Co'));
const png = await fetch(`${url}/card.png`); assert.equal(png.headers.get('content-type'), 'image/png');
assert.deepEqual(Buffer.from(await png.arrayBuffer()), card);
for (const [size, bytes] of [['square', square], ['story', story]]) {
  const asset = await fetch(`${url}/card-${size}.png`);
  assert.equal(asset.headers.get('content-type'), 'image/png');
  assert.deepEqual(Buffer.from(await asset.arrayBuffer()), bytes);
  assert.ok(html.includes(`/card-${size}.png`));
}
assert.equal((await fetch(url.replace('/u/', '/api/u/'), { method: 'DELETE', headers: { authorization: 'Bearer incorrect' } })).status, 403);
assert.equal((await fetch(url.replace('/u/', '/api/u/'), { method: 'DELETE', headers: { authorization: `Bearer ${deleteToken}` } })).status, 200);
assert.equal((await fetch(url)).status, 404); assert.equal((await fetch(`${url}/card.png`)).status, 404);
assert.equal((await fetch(`${url}/card-square.png`)).status, 404);
assert.equal((await fetch(`${url}/card-story.png`)).status, 404);
console.log('PASS: local Wrangler publish → HTML/OG/share → three identical PNGs → token-protected delete → all 404.');
