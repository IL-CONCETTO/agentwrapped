import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { claudeParser } from '../src/parsers/claude.js';
import { computeStats } from '../src/stats.js';
import type { Session } from '../src/types.js';

test('four distinct directories sharing a basename earn the project badge without publishing identities', async () => {
  const root = await mkdtemp(path.join(tmpdir(), 'wrapped-project-id-'));
  try {
    const directories = ['C:\\client-a\\frontend', 'C:\\client-b\\frontend', 'C:\\client-c\\frontend', 'C:\\client-d\\frontend', 'c:/client-d/frontend/'];
    await writeFile(path.join(root, 'sessions.jsonl'), directories.map((cwd, i) => JSON.stringify({ type: 'user', sessionId: `fixture-${i}`, timestamp: '2026-06-01T12:00:00Z', cwd, message: { content: 'build a feature' } })).join('\n'));
    const sessions: Session[] = [];
    for await (const s of claudeParser(root).parse({ year: 2026 })) sessions.push(s);
    const stats = computeStats(sessions, 2026);
    assert.ok(stats.badges?.includes('Context Switcher'));
    assert.equal(stats.wildCard, '4 projects juggled in a single day.');
    assert.doesNotMatch(JSON.stringify(stats), /client-|frontend|projectKey|[a-f0-9]{64}/);
    assert.doesNotMatch(JSON.stringify(computeStats(sessions, 2026, true)), /client-|projectKey|[a-f0-9]{64}/);
  } finally { await rm(root, { recursive: true, force: true }); }
});
