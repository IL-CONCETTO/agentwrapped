import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeStats } from '../src/stats.js';
import { validStats } from '../src/schema.js';

test('opt-in long project basenames remain publishable without weakening the schema', () => {
  const stats = computeStats([{ agent: 'Claude Code', id: 'fake', start: new Date(2026, 0, 1), end: new Date(2026, 0, 1), activeMs: 0, inputTokens: 0, outputTokens: 0, models: {}, promptCount: 1, project: 'long-project-'.repeat(10) }], 2026, true);
  assert.equal(stats.topProjects![0]!.name.length, 60);
  assert.equal(validStats(stats), true);
});
