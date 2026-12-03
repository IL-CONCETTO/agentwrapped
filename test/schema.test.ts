import { test } from 'node:test';
import assert from 'node:assert/strict';
import { renderCard } from '../src/card.js';
import { computeStats } from '../src/stats.js';
import { importSessions } from '../src/parsers/manual.js';
import { validPayload, validStats } from '../src/schema.js';

test('publish schema: actual card accepted, unknown keys, private objects, and oversize rejected', async () => {
  const stats = JSON.parse(JSON.stringify(computeStats(await importSessions('test/fixtures/demo.json'), 2026)));
  const cardPng = (await renderCard(stats)).toString('base64');
  assert.equal(validPayload({ stats, cardPng }), true);
  assert.equal(validPayload({ stats, cardPng, prompts: [] }), false);
  assert.equal(validPayload({ stats: { ...stats, sessions: [{ cwd: '/private' }] }, cardPng }), false);
  assert.equal(validPayload({ stats: { ...stats, inputTokens: -1 }, cardPng }), false);
  assert.equal(validPayload({ stats: { ...stats, persona: 'top 1%' }, cardPng }), false);
  assert.equal(validPayload({ stats, cardPng: 'x'.repeat(700000) }), false);
  assert.equal(validPayload({ stats, cardPng: Buffer.from('not a PNG').toString('base64') }), false);
  assert.equal(validStats({ ...stats, hourOfDay: [1, 2] }), false);
  assert.equal(validStats({ ...stats, agentSplit: [{ name: '/a/path', count: 1, percent: 100 }] }), false);
});
