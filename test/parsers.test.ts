import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import os from 'node:os';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { claudeParser } from '../src/parsers/claude.js';
import { codexParser } from '../src/parsers/codex.js';
import { aiderParser } from '../src/parsers/aider.js';
import { importSessions, manualSession } from '../src/parsers/manual.js';
import { activeTime } from '../src/stats.js';

const fixture = (name: string) => path.resolve('test/fixtures', name);
async function array<T>(iter: AsyncIterable<T>): Promise<T[]> { const values: T[] = []; for await (const value of iter) values.push(value); return values; }
test('Claude: prompts, cache accounting, dedupe, sidechains, malformed lines, year', async () => {
  const p = claudeParser(fixture('claude'));
  assert.equal(await p.detect(), true);
  const sessions = await array(p.parse({ year: 2026 }));
  assert.equal(sessions.length, 1);
  const s = sessions[0]!;
  assert.equal(s.inputTokens, 160); assert.equal(s.outputTokens, 90); assert.equal(s.cacheReadTokens, 500);
  assert.equal(s.promptCount, 1); assert.equal(s.project, 'private-repo'); assert.equal(s.topicHint, 'bug fix');
  assert.equal(activeTime(s.events!.map(e => e.timestamp)), 600000);
  assert.equal(p.diagnostics!.skippedLines, 1);
});
test('Codex: last cumulative total, repeated snapshots, metadata and model', async () => {
  const p = codexParser(fixture('codex'));
  const [s] = await array(p.parse({ year: 2026 }));
  assert.equal(s!.inputTokens, 1200); assert.equal(s!.outputTokens, 200); assert.equal(s!.cacheReadTokens, 300);
  assert.deepEqual(s!.models, { 'gpt-5-codex': 1400 }); assert.equal(s!.promptCount, 1);
  assert.equal(p.diagnostics!.skippedLines, 1);
});
test('Claude skips malformed nested content without losing later valid rows', async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'agentwrapped-parser-'));
  try {
    const rows = [
      { type: 'user', timestamp: '2026-01-01T12:00:00Z', sessionId: 'one', message: { content: { every: 'not a function' } } },
      { type: 'user', timestamp: '2026-01-01T12:01:00Z', sessionId: 'one', message: { content: 'fix a bug' } },
      { type: 'assistant', timestamp: '2026-01-01T12:02:00Z', sessionId: 'one', message: { model: 'claude-sonnet', usage: { input_tokens: 10, output_tokens: 20 } } },
    ];
    await writeFile(path.join(root, 'session.jsonl'), rows.map(r => JSON.stringify(r)).join('\n'));
    const parser = claudeParser(root);
    const sessions = await array(parser.parse({ year: 2026 }));
    assert.equal(sessions.length, 1);
    assert.equal(sessions[0]!.promptCount, 1);
    assert.equal(sessions[0]!.inputTokens + sessions[0]!.outputTokens, 30);
    assert.equal(parser.diagnostics!.skippedLines, 1);
  } finally { await rm(root, { recursive: true, force: true }); }
});
test('Aider: headers, k suffix, comma values, prompts, no invented hours', async () => {
  const p = aiderParser([fixture('aider')], fixture('aider'));
  assert.equal(await p.detect(), true);
  const sessions = await array(p.parse({ year: 2026 }));
  assert.equal(sessions.length, 1);
  assert.equal(sessions[0]!.inputTokens, 13000); assert.equal(sessions[0]!.outputTokens, 1400);
  assert.equal(sessions[0]!.promptCount, 2); assert.equal(sessions[0]!.timeKnown, false);
});
test('Generic import and Cursor preserve self-report labels and unknown stats', async () => {
  const sessions = await importSessions(fixture('demo.json'));
  assert.ok(sessions.length > 10);
  const answers = ['30', '', '12'];
  const s = await manualSession(async () => answers.shift()!, 2026, true);
  assert.equal(s.agent, 'Cursor (manual)'); assert.equal(s.reportedSessions, 30); assert.equal(s.reportedActiveDays, 12);
  assert.equal(s.tokensKnown, false); assert.equal(s.timeKnown, false); assert.equal(s.selfReported, true);
});
