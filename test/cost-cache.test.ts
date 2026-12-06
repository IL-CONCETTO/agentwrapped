import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { computeStats } from '../src/stats.js';
import { listPrice, PRICES_DATE } from '../src/prices.js';
import { validStats } from '../src/schema.js';
import { localPage } from '../src/pages.js';
import { claudeParser } from '../src/parsers/claude.js';
import type { Session } from '../src/types.js';

const session = (extra: Partial<Session> = {}): Session => ({
  agent: 'Claude Code', id: 'private-session', start: new Date('2026-01-01T12:00:00Z'), end: new Date('2026-01-01T12:10:00Z'), activeMs: 600000,
  inputTokens: 1_000_000, outputTokens: 1_000_000, cacheReadTokens: 3_000_000, models: { 'claude-sonnet-4-5': 2_000_000 },
  usage: { 'claude-sonnet-4-5': { input: 1_000_000, output: 1_000_000, cacheRead: 3_000_000, cacheWrite: 0 } }, promptCount: 1, ...extra,
});

test('list price covers input, output, cache reads and cache writes; unknown models have no price', () => {
  const usage = { input: 1e6, output: 1e6, cacheRead: 1e6, cacheWrite: 1e6 };
  assert.equal(listPrice('anthropic/claude-sonnet-4-5-20250929', usage), 3 + 15 + 0.3 + 3.75);
  assert.equal(listPrice('gpt-5-codex', usage), 1.25 + 10 + 0.125 + 1.25);
  assert.equal(listPrice('some-local-model', usage), undefined);
  assert.equal(listPrice('constructor', usage), undefined);
});

test('cost and cache rate are exact for fully recorded sessions', () => {
  const stats = computeStats([session()], 2026);
  assert.deepEqual(stats.apiCost, { usd: 18.9, partial: false, pricedAt: PRICES_DATE });
  assert.deepEqual(stats.cacheHit, { percent: 75, partial: false });
  assert.equal(validStats(stats), true);
  const html = localPage(stats);
  assert.match(html, /API equivalent cost<\/span><strong>\$18\.90</);
  assert.match(html, /Cache hit rate<\/span><strong>75%</);
});

test('unpriced or unrecorded usage makes the figures partial, never zero', () => {
  const stats = computeStats([
    session(),
    session({ id: 'b', models: { 'mystery-model': 2_000_000 }, usage: { 'mystery-model': { input: 1e6, output: 1e6, cacheRead: 0, cacheWrite: 0 } }, cacheReadTokens: undefined }),
  ], 2026);
  assert.deepEqual(stats.apiCost, { usd: 18.9, partial: true, pricedAt: PRICES_DATE });
  assert.deepEqual(stats.cacheHit, { percent: 75, partial: true });
  const html = localPage(stats);
  assert.match(html, /API equivalent cost · partial/);
  assert.match(html, /Cache hit rate · partial/);
});

test('an agent whose logs never record a cache read is left out of the rate, not counted as misses', () => {
  const noCounter = session({ id: 'c', agent: 'Cursor', cacheReadTokens: 0 });
  assert.deepEqual(computeStats([session(), noCounter], 2026).cacheHit, { percent: 75, partial: true });
  assert.equal(computeStats([noCounter], 2026).cacheHit, undefined);
});

test('both stats are hidden when no agent recorded what they need', () => {
  const stats = computeStats([session({ usage: undefined, cacheReadTokens: undefined, models: {} })], 2026);
  assert.equal(stats.apiCost, undefined);
  assert.equal(stats.cacheHit, undefined);
  assert.doesNotMatch(localPage(stats), /class="story-beat bill"/);
  const unpriced = computeStats([session({ usage: { 'mystery-model': { input: 5, output: 5, cacheRead: 0, cacheWrite: 0 } } })], 2026);
  assert.equal(unpriced.apiCost, undefined);
});

test('older shares stay valid and malformed new fields are rejected', () => {
  const stats = computeStats([session()], 2026);
  const { apiCost, cacheHit, ...old } = stats;
  assert.equal(validStats(old), true);
  assert.equal(validStats({ ...stats, apiCost: { ...apiCost, note: '/home/me/secret' } }), false);
  assert.equal(validStats({ ...stats, apiCost: { ...apiCost, pricedAt: 'a prompt' } }), false);
  assert.equal(validStats({ ...stats, cacheHit: { percent: 140, partial: false } }), false);
});

test('Claude Code cache writes are priced at the cache-write rate', async () => {
  const sessions: Session[] = [];
  for await (const s of claudeParser(path.resolve('test/fixtures/claude')).parse({ year: 2026 })) sessions.push(s);
  assert.deepEqual(sessions[0]!.usage, { 'claude-sonnet-4-5': { input: 140, output: 90, cacheRead: 500, cacheWrite: 20 } });
  const stats = computeStats(sessions, 2026);
  assert.equal(stats.cacheHit?.percent, 75.8);
});
