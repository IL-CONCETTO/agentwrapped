import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeStats } from '../src/stats.js';
import { modelExtremes, modelName } from '../src/models.js';
import { validStats } from '../src/schema.js';
import { publishedPage } from '../worker/pages.js';
import type { Session } from '../src/types.js';

const session = (models: Record<string, number>, extra: Partial<Session> = {}): Session => ({
  agent: 'Claude Code', id: 'private-session', start: new Date('2026-01-01T12:00:00Z'), end: new Date('2026-01-01T12:10:00Z'), activeMs: 600000,
  inputTokens: 90, outputTokens: 10, cacheReadTokens: 9000, models, promptCount: 1, ...extra,
});

test('named rankings use recorded tokens, not session frequency or cache reads', () => {
  const stats = computeStats([session({ 'claude-sonnet-4-5': 100 }), session({ 'claude-sonnet-4-5': 100 }), session({ 'gpt-5-codex': 5000 }, { inputTokens: 4000, outputTokens: 1000 })], 2026);
  assert.equal(stats.totalTokens, 5200);
  assert.equal(stats.cacheReadTokens, 27000);
  assert.deepEqual(stats.modelUsage, [{ name: 'gpt-5-codex', tokens: 5000 }, { name: 'claude-sonnet-4-5', tokens: 200 }]);
  assert.deepEqual(modelExtremes(stats.modelUsage), { most: [stats.modelUsage![0]], least: [stats.modelUsage![1]] });
  assert.ok(validStats(stats));
});

test('unmeasured, zero, manual, unknown and out-of-year models are not least-used', () => {
  const stats = computeStats([
    session({ 'claude-sonnet-4-5': 100, 'gpt-5': 0, unknown: 2 }),
    session({ 'gpt-5-codex': 1 }, { tokensKnown: false }),
    session({ 'gemini-2.5-pro': 1 }, { selfReported: true }),
    session({ 'gpt-4': 1 }, { start: new Date('2025-01-01T12:00:00Z') }),
  ], 2026);
  assert.deepEqual(stats.modelUsage, [{ name: 'claude-sonnet-4-5', tokens: 100 }]);
  assert.deepEqual(modelExtremes(stats.modelUsage).least, []);
  assert.equal(computeStats([session({ 'gpt-5': 0 }, { tokensKnown: false })], 2026).modelUsage, undefined);
});

test('provider aliases combine; paths, markup and unknown model identifiers stay private', () => {
  const stats = computeStats([session({ 'anthropic/Claude-Sonnet-4-5': 40, 'claude-sonnet-4-5': 60, '/private/claude-project': 9, 'claude-<secret>': 1 })], 2026);
  assert.deepEqual(stats.modelUsage, [{ name: 'claude-sonnet-4-5', tokens: 100 }]);
  assert.equal(modelName('openai/gpt-5-codex'), 'gpt-5-codex');
  assert.equal(modelName('deepseek/deepseek-v3.2'), 'deepseek-v3.2');
  assert.equal(modelName('qwen3-coder'), 'qwen3-coder');
  assert.equal(modelName('claude-private/project'), undefined);
  assert.doesNotMatch(JSON.stringify(stats), /private\/|<secret>/);
  assert.equal(validStats({ ...stats, modelUsage: [{ name: '/private/claude-project', tokens: 5 }] }), false);
  assert.equal(validStats({ ...stats, modelUsage: [{ name: 'gpt-5', tokens: 0 }] }), false);
});

test('ties preserve every winner and all-equal models do not invent a least-used loser', () => {
  const stats = computeStats([session({ 'gpt-5': 100, 'claude-opus-4-5': 100, 'gemini-2.5-pro': 10 })], 2026);
  assert.equal(modelExtremes(stats.modelUsage).most.length, 2);
  assert.equal(modelExtremes(stats.modelUsage).least[0]!.name, 'gemini-2.5-pro');
  const tied = computeStats([session({ 'gpt-5': 100, 'claude-opus-4-5': 100 })], 2026);
  assert.equal(modelExtremes(tied.modelUsage).most.length, 2);
  assert.deepEqual(modelExtremes(tied.modelUsage).least, []);
});

test('tokenmaxxing page includes exact breakdown and honest model extrema without JS', async () => {
  const stats = computeStats([session({ 'claude-sonnet-4-5': 90, 'gpt-5-codex': 10 }), session({}, { tokensKnown: false })], 2026);
  const html = await publishedPage(stats, 'abcdefghij', 'https://example.test').text();
  assert.match(html, /Tokenmaxxing/);
  assert.match(html, /Input tokens<\/dt><dd>90/);
  assert.match(html, /Output tokens<\/dt><dd>10/);
  assert.match(html, /Cache reads · separate<\/dt><dd>18,000/);
  assert.match(html, /Most-used model/);
  assert.match(html, /Least-used model/);
  assert.match(html, /Missing usage is not zero/);
  assert.match(html, /partial view/);
  const legacy = { ...stats }; delete legacy.modelUsage;
  assert.ok(validStats(legacy));
  assert.match(await publishedPage(legacy, 'abcdefghij', 'https://example.test').text(), /usage is unavailable/);
});
