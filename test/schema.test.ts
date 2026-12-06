import { test } from 'node:test';
import assert from 'node:assert/strict';
import { renderCards } from '../src/card.js';
import { computeStats } from '../src/stats.js';
import { importSessions } from '../src/parsers/manual.js';
import { validPayload, validStats } from '../src/schema.js';

test('publish schema: actual card accepted, unknown keys, private objects, and oversize rejected', async () => {
  const stats = JSON.parse(JSON.stringify(computeStats(await importSessions('test/fixtures/demo.json'), 2026)));
  const cards = await renderCards(stats);
  const cardPng = cards.wide.toString('base64'), squarePng = cards.square.toString('base64'), storyPng = cards.story.toString('base64');
  const payload = { stats, cardPng, squarePng, storyPng };
  assert.equal(validPayload(payload), true);
  assert.equal(validPayload({ ...payload, squarePng: storyPng }), false);
  assert.equal(validPayload({ ...payload, storyPng: squarePng }), false);
  assert.equal(validPayload({ ...payload, storyPng: undefined }), false);
  assert.equal(validPayload({ stats, cardPng, prompts: [] }), false);
  assert.equal(validPayload({ ...payload, stats: { ...stats, sessions: [{ cwd: '/private' }] } }), false);
  assert.equal(validPayload({ ...payload, stats: { ...stats, inputTokens: -1 } }), false);
  assert.equal(validPayload({ ...payload, stats: { ...stats, persona: 'top 1%' } }), false);
  assert.equal(validPayload({ stats, cardPng: 'x'.repeat(700000) }), false);
  assert.equal(validPayload({ stats, cardPng: Buffer.from('not a PNG').toString('base64') }), false);
  assert.equal(validStats({ ...stats, hourOfDay: [1, 2] }), false);
  assert.equal(validStats({ ...stats, agentSplit: [{ name: '/a/path', count: 1, percent: 100 }] }), false);
});

test('parallel and autonomous run fields are optional and numeric only', () => {
  const stats = computeStats([], 2026);
  assert.equal(validStats(stats), true);
  assert.equal(validStats({ ...stats, parallel: { peak: 3, hours: 1.5, partial: false }, autonomousRun: { minutes: 95, partial: true } }), true);
  assert.equal(validStats({ ...stats, parallel: { peak: 0, hours: 0, partial: false } }), false);
  assert.equal(validStats({ ...stats, parallel: { peak: 2, hours: 1, partial: false, sessions: ['a'] } }), false);
  assert.equal(validStats({ ...stats, autonomousRun: { minutes: '95', partial: false } }), false);
});
