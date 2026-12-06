import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import os from 'node:os';
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import { claudeParser } from '../src/parsers/claude.js';
import { codexParser } from '../src/parsers/codex.js';
import { importSessions } from '../src/parsers/manual.js';
import { addTally, promptTally, replyTally } from '../src/phrases.js';
import { computeStats } from '../src/stats.js';
import { validStats } from '../src/schema.js';
import { localPage, publishedPage } from '../src/pages.js';
import type { Session } from '../src/types.js';

async function array<T>(iter: AsyncIterable<T>): Promise<T[]> { const values: T[] = []; for await (const value of iter) values.push(value); return values; }
const session = (agent: string, extra: Partial<Session> = {}): Session => ({ agent, id: agent, start: new Date('2026-03-01T10:00:00Z'), end: new Date('2026-03-01T10:30:00Z'), activeMs: 1800000, inputTokens: 100, outputTokens: 50, models: {}, promptCount: 4, ...extra });

test('fixed lists match whole words, any case, every occurrence', () => {
  assert.deepEqual(promptTally('PLEASE fix this damn test. Thanks, thank you!'), { prompts: 1, swears: 1, please: 1, thanks: 2 });
  assert.deepEqual(promptTally('wtf, this shitty build is fucking broken'), { prompts: 1, swears: 3, please: 0, thanks: 0 });
  assert.deepEqual(promptTally('assess the class in the Scunthorpe shiitake passage, pleased with the thanksgiving hello'), { prompts: 1, swears: 0, please: 0, thanks: 0 });
  assert.deepEqual(replyTally("You're absolutely right! And you are Absolutely Right again. You’re absolutely right."), { replies: 1, count: 3 });
  assert.deepEqual(replyTally('You are right, absolutely.'), { replies: 1, count: 0 });
});
test('injected wrappers and pasted code are not the person, empty text is not read', () => {
  assert.deepEqual(promptTally('<system-reminder>please, damn</system-reminder>rename it\n```\n// thanks, shit\n```'), { prompts: 1, swears: 0, please: 0, thanks: 0 });
  assert.equal(promptTally('  '), undefined); assert.equal(replyTally(''), undefined);
  assert.deepEqual(addTally(undefined, replyTally('ok')), { replies: 1, count: 0 });
  assert.deepEqual(addTally({ replies: 2, count: 1 }, { replies: 1, count: 3 }), { replies: 3, count: 4 });
});
test('Claude and Codex logs yield totals only; repeated rows count once', async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'aw-phrases-'));
  try {
    const claude = path.join(root, 'claude', 'project'); await mkdir(claude, { recursive: true });
    const row = (o: object) => JSON.stringify({ sessionId: 'one', cwd: '/fake/app', ...o });
    const reply = row({ type: 'assistant', uuid: 'a1', timestamp: '2026-01-01T12:01:00Z', message: { id: 'm1', model: 'claude-sonnet-4-5', content: [{ type: 'text', text: "You're absolutely right! I missed the null check." }], usage: { input_tokens: 10, output_tokens: 20 } }, requestId: 'r1' });
    await writeFile(path.join(claude, 'one.jsonl'), [
      row({ type: 'user', uuid: 'u1', timestamp: '2026-01-01T12:00:00Z', message: { content: 'please fix the damn login bug' } }),
      row({ type: 'assistant', uuid: 'a0', timestamp: '2026-01-01T12:00:59Z', message: { id: 'm1', model: 'claude-sonnet-4-5', content: [{ type: 'thinking', thinking: 'hmm' }], usage: { input_tokens: 10, output_tokens: 20 } }, requestId: 'r1' }),
      reply, reply,
      row({ type: 'assistant', uuid: 'a1b', timestamp: '2026-01-01T12:01:02Z', message: { id: 'm1', model: 'claude-sonnet-4-5', content: [{ type: 'text', text: 'You are absolutely right about the test too.' }], usage: { input_tokens: 10, output_tokens: 20 } }, requestId: 'r1' }),
      row({ type: 'assistant', uuid: 'a2', timestamp: '2026-01-01T12:01:05Z', message: { id: 'm1', model: 'claude-sonnet-4-5', content: [{ type: 'tool_use', name: 'Edit' }], usage: { input_tokens: 10, output_tokens: 20 } }, requestId: 'r1' }),
      row({ type: 'user', uuid: 'u2', timestamp: '2026-01-01T12:02:00Z', message: { content: [{ type: 'tool_result', content: 'damn please thanks' }] } }),
      row({ type: 'user', uuid: 'u3', timestamp: '2026-01-01T12:03:00Z', message: { content: [{ type: 'text', text: 'thanks, that works' }] } }),
      row({ type: 'assistant', uuid: 'a3', timestamp: '2026-01-01T12:04:00Z', message: { id: 'm2', model: 'claude-sonnet-4-5', content: [{ type: 'text', text: 'Done.' }], usage: { input_tokens: 5, output_tokens: 5 } }, requestId: 'r2' })
    ].join('\n'));
    const [c] = await array(claudeParser(path.join(root, 'claude')).parse({ year: 2026 }));
    assert.deepEqual(c!.manners, { prompts: 2, swears: 1, please: 1, thanks: 1 });
    assert.deepEqual(c!.agreement, { replies: 2, count: 2 });

    const codex = path.join(root, 'codex', 'sessions'); await mkdir(codex, { recursive: true });
    await writeFile(path.join(codex, 'rollout-2026-01-02T10-00-00-abc.jsonl'), [
      { timestamp: '2026-01-02T10:00:00Z', type: 'session_meta', payload: { id: 'abc', cwd: '/fake/app' } },
      { timestamp: '2026-01-02T10:00:01Z', type: 'event_msg', payload: { type: 'user_message', message: 'wtf is this, pls undo' } },
      { timestamp: '2026-01-02T10:00:05Z', type: 'event_msg', payload: { type: 'agent_message', message: 'You are absolutely right, reverting.' } },
      { timestamp: '2026-01-02T10:00:05Z', type: 'response_item', payload: { type: 'message', role: 'assistant', content: [{ type: 'output_text', text: 'You are absolutely right, reverting.' }] } }
    ].map(r => JSON.stringify(r)).join('\n'));
    const [x] = await array(codexParser(path.join(root, 'codex')).parse({ year: 2026 }));
    assert.deepEqual(x!.manners, { prompts: 1, swears: 1, please: 1, thanks: 0 });
    assert.deepEqual(x!.agreement, { replies: 1, count: 1 });

    const stats = computeStats([c!, x!], 2026);
    assert.deepEqual(stats.manners, { prompts: 3, swears: 2, please: 2, thanks: 1, partial: false });
    assert.deepEqual(stats.agreement, { replies: 3, count: 3, partial: false });
    const published = JSON.stringify(stats) + await publishedPage(stats, 'abcdefghij', 'https://wrapped.test').text() + localPage(stats);
    for (const text of ['damn', 'wtf is', 'pls undo', 'login bug', 'null check', 'reverting', '/fake/']) assert.ok(!published.includes(text), text);
  } finally { await rm(root, { recursive: true, force: true }); }
});
test('missing text is not zero: partial is labelled, and nothing recorded hides the stat', async () => {
  const none = computeStats([session('Claude Code'), session('Aider')], 2026);
  assert.equal(none.manners, undefined); assert.equal(none.agreement, undefined);
  assert.doesNotMatch(localPage(none), /swear jar|absolutely right/i);

  const stats = computeStats([
    session('Claude Code', { manners: { prompts: 40, swears: 6, please: 9, thanks: 3 }, agreement: { replies: 120, count: 17 } }),
    session('Aider', { manners: { prompts: 10, swears: 0, please: 1, thanks: 0 } })
  ], 2026);
  assert.deepEqual(stats.manners, { prompts: 50, swears: 6, please: 10, thanks: 3, partial: false });
  assert.deepEqual(stats.agreement, { replies: 120, count: 17, partial: true });
  assert.equal(validStats(stats), true);
  for (const html of [localPage(stats), await publishedPage(stats, 'abcdefghij', 'https://wrapped.test').text()]) {
    assert.match(html, /Said 17 times\./); assert.match(html, /counted in 120 agent replies read \/ partial logs/);
    assert.match(html, /6 swears<\/strong><span>12 per 100 prompts/); assert.match(html, /26 per 100 prompts<\/strong><span>10 please · 3 thanks/);
    assert.match(html, /Counted in 50 prompts read\. /);
  }
});
test('shares stay valid without the new fields and reject anything but totals', () => {
  const stats = computeStats([session('Claude Code', { manners: { prompts: 4, swears: 1, please: 0, thanks: 0 }, agreement: { replies: 2, count: 0 } })], 2026);
  const { manners, agreement, ...older } = stats;
  assert.equal(validStats(older), true); assert.equal(validStats(stats), true);
  assert.equal(validStats({ ...stats, manners: { ...manners, words: { damn: 1 } } }), false);
  assert.equal(validStats({ ...stats, manners: { ...manners, swears: 'damn' } }), false);
  assert.equal(validStats({ ...stats, agreement: { ...agreement, count: -1 } }), false);
  assert.equal(validStats({ ...stats, agreement: { ...agreement, replies: 0 } }), false);
  assert.equal(validStats({ ...stats, agreement: { replies: 2, count: 1 } }), false);
});
test('imports carry whole totals that a share accepts', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'aw-import-'));
  try {
    const file = path.join(dir, 'in.json');
    await writeFile(file, JSON.stringify([{ agent: 'Claude Code', start: '2026-01-01T00:00:00Z', end: '2026-01-01T01:00:00Z', activeMs: 1000, inputTokens: 1, outputTokens: 1, models: {}, promptCount: 3, manners: { prompts: 3.9, swears: 1.5, please: 0.2, thanks: 2 }, agreement: { replies: 4.7, count: 1.2 } }]));
    const stats = computeStats(await importSessions(file), 2026);
    assert.deepEqual(stats.manners, { prompts: 3, swears: 1, please: 0, thanks: 2, partial: false }); assert.deepEqual(stats.agreement, { replies: 4, count: 1, partial: false });
    assert.equal(validStats(stats), true);
  } finally { await rm(dir, { recursive: true, force: true }); }

  const [s] = await importSessions('test/fixtures/manners.json');
  assert.deepEqual(s!.manners, { prompts: 212, swears: 9, please: 31, thanks: 12 }); assert.deepEqual(s!.agreement, { replies: 640, count: 47 });
});
