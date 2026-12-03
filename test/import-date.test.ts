import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { importSessions } from '../src/parsers/manual.js';

test('date-only imports mean local midnight, including January 1 west of UTC', async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'aw-date-'));
  const previous = process.env.TZ;
  try {
    process.env.TZ = 'America/Los_Angeles';
    const file = path.join(root, 'sessions.json');
    await writeFile(file, JSON.stringify([{ agent: 'Fake', start: '2026-01-01', events: ['2026-01-01'] }]));
    const [session] = await importSessions(file);
    assert.equal(session!.start.getFullYear(), 2026);
    assert.equal(session!.start.getHours(), 0);
    assert.equal(session!.events![0]!.timestamp.getFullYear(), 2026);
  } finally {
    if (previous === undefined) delete process.env.TZ; else process.env.TZ = previous;
    await rm(root, { recursive: true, force: true });
  }
});
