import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { aiderParser } from '../src/parsers/aider.js';
import { codexParser } from '../src/parsers/codex.js';
import type { Parser, Session } from '../src/types.js';

const collect = async (parser: Parser): Promise<Session[]> => { const sessions: Session[] = []; for await (const s of parser.parse({ year: 2026 })) sessions.push(s); return sessions; };

test('Aider models need a user attempt, not just an unused startup declaration', async () => {
  const root = await mkdtemp(path.join(tmpdir(), 'wrapped-aider-model-'));
  try {
    await writeFile(path.join(root, '.aider.chat.history.md'), '# aider chat started at 2026-06-01 12:00:00\n> Model: gpt-5\n# aider chat started at 2026-06-01 13:00:00\n> Model: claude-sonnet\n#### build a feature\n');
    const sessions = await collect(aiderParser([], root));
    assert.deepEqual(sessions[0]!.models, {});
    assert.deepEqual(sessions[1]!.models, { 'claude-sonnet': 0 });
    assert.equal(sessions[1]!.tokensKnown, false);
  } finally { await rm(root, { recursive: true, force: true }); }
});

test('Codex models need an assistant event, not just an unused turn configuration', async () => {
  const root = await mkdtemp(path.join(tmpdir(), 'wrapped-codex-model-'));
  try {
    await mkdir(path.join(root, 'sessions'));
    const timestamp = '2026-06-01T12:00:00Z';
    await writeFile(path.join(root, 'sessions', 'fixture.jsonl'), [
      { type: 'session_meta', timestamp, payload: { id: 'fixture', model: 'gpt-5' } },
      { type: 'turn_context', timestamp, payload: { model: 'claude-sonnet' } },
      { type: 'event_msg', timestamp, payload: { type: 'user_message', message: 'build a feature' } },
      { type: 'response_item', timestamp, payload: { type: 'message', role: 'assistant', content: [] } },
      { type: 'turn_context', timestamp, payload: { model: 'gemini-2.5-pro' } },
    ].map(row => JSON.stringify(row)).join('\n'));
    const [session] = await collect(codexParser(root));
    assert.deepEqual(session!.models, { 'claude-sonnet': 0 });
    assert.equal(session!.tokensKnown, false);
  } finally { await rm(root, { recursive: true, force: true }); }
});
