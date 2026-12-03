import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { claudeParser } from '../src/parsers/claude.js';

test('Claude-Mem observer cwd and bootstrap exclude whole sessions, not similarly named human projects', async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'aw-observer-'));
  try {
    const row = (sessionId: string, uuid: string, content: unknown, cwd?: string, type = 'user') => ({ sessionId, uuid, type, timestamp: '2026-01-01T12:00:00Z', cwd, message: { content, model: 'claude-sonnet', ...(type === 'assistant' ? { usage: { input_tokens: 10000, output_tokens: 10000 } } : {}) } });
    const rows = [
      row('windows-background', 'w1', 'unrecognized automation', 'C:\\Users\\fixture\\.claude-mem\\observer-sessions'),
      row('windows-background', 'w2', 'stored observation', undefined, 'assistant'),
      row('legacy-background', 'l1', 'already charged tokens', '/work/real-project', 'assistant'),
      row('legacy-background', 'l2', 'You are a Claude-Mem, a specialized observer tool for creating searchable memory FOR FUTURE SESSIONS.\n<observed_from_primary_session><user_request>fix a fake error</user_request></observed_from_primary_session>', '/work/real-project'),
      row('normal-human', 'h1', [ { type: 'text', text: '<system-reminder>outer <system-reminder>fix boilerplate</system-reminder> context</system-reminder>' }, { type: 'text', text: 'Build a real feature' } ], '/work/observer-sessions'),
      row('normal-human', 'h2', 'done', undefined, 'assistant'),
      row('wrapper-first', 'm1', '<system-reminder>fix boilerplate</system-reminder>', '/work/project'),
      row('wrapper-first', 'm2', 'Refactor the parser', '/work/project'),
      row('mentions-plugin', 'p1', 'Docs for Claude-Mem, a specialized observer tool, and observer-sessions', '/work/project'),
    ];
    await writeFile(path.join(root, 'sessions.jsonl'), rows.map(row => JSON.stringify(row)).join('\n'));
    const parser = claudeParser(root), sessions = [];
    for await (const session of parser.parse({ year: 2026 })) sessions.push(session);
    assert.deepEqual(sessions.map(s => s.id).sort(), ['mentions-plugin', 'normal-human', 'wrapper-first']);
    assert.equal(sessions.find(s => s.id === 'normal-human')?.topicHint, 'new feature');
    assert.equal(sessions.find(s => s.id === 'normal-human')?.project, 'observer-sessions');
    assert.equal(sessions.find(s => s.id === 'wrapper-first')?.topicHint, 'refactor');
    assert.equal(sessions.reduce((n, s) => n + s.inputTokens + s.outputTokens, 0), 20000);
    assert.equal(parser.diagnostics?.excludedBackgroundSessions, 2);
  } finally { await rm(root, { recursive: true, force: true }); }
});
