import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import Database from 'better-sqlite3';
import { claudeParser } from '../src/parsers/claude.js';
import { codexParser } from '../src/parsers/codex.js';
import { geminiParser } from '../src/parsers/gemini.js';
import { opencodeParser } from '../src/parsers/opencode.js';
import { importSessions } from '../src/parsers/manual.js';
import { computeStats } from '../src/stats.js';
import { validStats } from '../src/schema.js';
import { localPage, publishedPage } from '../src/pages.js';
import type { Parser, Session } from '../src/types.js';

const all = async (parser: Parser): Promise<Session[]> => { const out: Session[] = []; for await (const s of parser.parse({ year: 2026 })) out.push(s); return out; };
const jsonl = (rows: unknown[]) => rows.map(row => JSON.stringify(row)).join('\n');
async function put(root: string, file: string, data: unknown) { const p = path.join(root, file); await mkdir(path.dirname(p), { recursive: true }); await writeFile(p, typeof data === 'string' ? data : JSON.stringify(data)); }
const counts = (s: Session) => [s.toolCalls, s.agentRuns, s.compactions];
const temp = async (run: (root: string) => Promise<void>) => { const root = await mkdtemp(path.join(tmpdir(), 'wrapped-activity-')); try { await run(root); } finally { await rm(root, { recursive: true, force: true }); } };

test('Claude Code: tool_use blocks, Agent/Task launches and compact boundaries count once each', () => temp(async root => {
  const row = (type: string, minute: number, extra: object) => ({ type, timestamp: `2026-02-02T10:${String(minute).padStart(2, '0')}:00`, sessionId: 'c1', ...extra });
  const tool = (id: string, name: string) => ({ type: 'tool_use', id, name, input: { command: 'cat /private/secret' } });
  await put(root, 'p/session.jsonl', jsonl([
    row('user', 0, { uuid: 'u1', message: { role: 'user', content: 'fix the bug' } }),
    // One assistant message is written as one row per content block, sharing message.id.
    row('assistant', 1, { uuid: 'a1', message: { id: 'm1', content: [{ type: 'text', text: 'on it' }] } }),
    row('assistant', 1, { uuid: 'a2', message: { id: 'm1', content: [tool('t1', 'Bash')] } }),
    row('assistant', 1, { uuid: 'a3', message: { id: 'm1', content: [tool('t2', 'Agent'), tool('t3', 'Task'), tool('t4', 'TaskUpdate')] } }),
    row('assistant', 2, { uuid: 'a3', message: { id: 'm1', content: [tool('t2', 'Agent')] } }),
    row('assistant', 3, { uuid: 's1', isSidechain: true, message: { id: 'side', content: [tool('t9', 'Read')] } }),
    row('system', 4, { uuid: 'cb1', subtype: 'compact_boundary', compactMetadata: { trigger: 'auto', preTokens: 150000 } }),
    row('system', 4, { uuid: 'cb1', subtype: 'compact_boundary' }),
    row('system', 5, { uuid: 'x', subtype: 'turn_duration' }),
    { type: 'assistant', timestamp: '2025-02-02T10:00:00', sessionId: 'c1', message: { id: 'old', content: [tool('t0', 'Bash')] } },
  ]));
  await put(root, 'p/quiet.jsonl', jsonl([{ type: 'user', timestamp: '2026-03-01T10:00:00', sessionId: 'c2', uuid: 'q', message: { content: 'hello' } }]));
  const sessions = (await all(claudeParser(root))).sort((a, b) => a.id.localeCompare(b.id));
  assert.deepEqual(sessions.map(counts), [[4, 2, 1], [0, 0, 0]]);
}));

test('Codex CLI: tool-call response items, spawn_agent and compacted rows; outputs, other years, sub-agents and forks are not counted', () => temp(async root => {
  const item = (minute: number, payload: object, type = 'response_item') => ({ timestamp: `2026-03-03T08:${String(minute).padStart(2, '0')}:00Z`, type, payload });
  await put(root, 'sessions/rollout.jsonl', jsonl([
    { timestamp: '2026-03-03T08:00:00Z', type: 'session_meta', payload: { id: 'x1', cwd: '/private/repo' } },
    item(1, { type: 'function_call', name: 'shell', arguments: '{"cmd":"cat /private/secret"}', call_id: 'c1' }),
    item(2, { type: 'function_call_output', call_id: 'c1', output: 'secret output' }),
    item(3, { type: 'local_shell_call', status: 'completed' }),
    item(4, { type: 'custom_tool_call', name: 'apply_patch', call_id: 'c2' }),
    item(5, { type: 'web_search_call' }), item(6, { type: 'tool_search_call' }), item(6, { type: 'image_generation_call', status: 'completed' }),
    item(7, { type: 'function_call', name: 'spawn_agent', call_id: 'c3' }),
    item(8, { type: 'message', role: 'assistant' }), item(9, { type: 'reasoning' }),
    item(10, { message: 'private summary' }, 'compacted'),
    { timestamp: '2025-03-03T08:00:00Z', type: 'response_item', payload: { type: 'function_call', name: 'shell' } },
    { timestamp: '2025-03-03T08:00:00Z', type: 'compacted', payload: {} },
  ]));
  const call = item(1, { type: 'function_call', name: 'shell', call_id: 'c1' }), prompt = item(1, { type: 'user_message', message: 'go' }, 'event_msg');
  const meta = (extra: object) => ({ timestamp: '2026-03-04T08:00:00Z', type: 'session_meta', payload: { cwd: '/private/repo', ...extra } });
  await put(root, 'sessions/sub.jsonl', jsonl([meta({ id: 'x2', source: { subagent: { thread_spawn: { parent_thread_id: 'x1', depth: 1 } } } }), prompt, call, item(2, {}, 'compacted')]));
  await put(root, 'sessions/fork.jsonl', jsonl([meta({ id: 'x3', forked_from_id: 'x1', source: 'cli' }), prompt, call, item(2, {}, 'compacted')]));
  const sessions = (await all(codexParser(root))).sort((a, b) => a.id.localeCompare(b.id));
  assert.deepEqual(sessions.map(counts), [[7, 1, 1], [0, 0, 0], [undefined, undefined, undefined]]);
}));

test('Gemini CLI: toolCalls on kept messages only; agent runs and compactions stay unknown', () => temp(async root => {
  const call = (id: string) => ({ id, name: 'run_shell_command', args: { command: 'cat /private/secret' }, status: 'success' });
  await put(root, 'tmp/one/chats/session-a.jsonl', jsonl([
    { sessionId: 'g1', startTime: '2026-06-02T12:00:00Z', kind: 'main' },
    { id: 'u1', type: 'user', timestamp: '2026-06-02T12:00:00Z', content: 'build it' },
    { id: 'a1', type: 'gemini', timestamp: '2026-06-02T12:01:00Z', toolCalls: [call('t1')] },
    { id: 'a1', type: 'gemini', timestamp: '2026-06-02T12:01:00Z', toolCalls: [call('t1'), call('t2')] },
    { id: 'u2', type: 'user', timestamp: '2026-06-02T12:02:00Z', content: 'rewound' },
    { id: 'a2', type: 'gemini', timestamp: '2026-06-02T12:03:00Z', toolCalls: [call('t3')] },
    { $rewindTo: 'u2' },
    { id: 'a3', type: 'gemini', timestamp: '2026-06-02T12:04:00Z' },
  ]));
  assert.deepEqual((await all(geminiParser(root))).map(counts), [[2, undefined, undefined]]);
}));

test('OpenCode: tool and compaction parts in legacy JSON and SQLite v1, tool content and compaction messages in v2', () => temp(async root => {
  const t = Date.UTC(2026, 5, 1, 12), tool = (name: string) => ({ type: 'tool', callID: 'c', tool: name, state: { status: 'completed', input: { command: 'cat /private/secret' } } });
  await put(root, 'storage/session/project/ses_json.json', { id: 'ses_json', time: { created: t } });
  await put(root, 'storage/message/ses_json/m1.json', { id: 'm1', role: 'user', time: { created: t } });
  await put(root, 'storage/part/m1/p1.json', { type: 'text', text: 'add a feature' });
  await put(root, 'storage/part/m1/p2.json', { type: 'compaction', auto: true });
  await put(root, 'storage/message/ses_json/m2.json', { id: 'm2', role: 'assistant', time: { created: t + 60000 } });
  await put(root, 'storage/part/m2/p1.json', tool('bash'));
  await put(root, 'storage/part/m2/p2.json', tool('task'));
  await put(root, 'storage/part/m2/p3.json', { type: 'text', text: 'done' });
  const writer = new Database(path.join(root, 'opencode.db'));
  writer.exec('CREATE TABLE session_v2(id TEXT PRIMARY KEY,parent_id TEXT,directory TEXT,time_created INTEGER); CREATE TABLE session_message(id TEXT PRIMARY KEY,session_id TEXT,type TEXT,time_created INTEGER,data TEXT); CREATE TABLE session(id TEXT PRIMARY KEY,parent_id TEXT,directory TEXT,time_created INTEGER); CREATE TABLE message(id TEXT PRIMARY KEY,session_id TEXT,time_created INTEGER,data TEXT); CREATE TABLE part(id TEXT PRIMARY KEY,message_id TEXT,data TEXT)');
  writer.prepare('INSERT INTO session_v2 VALUES(?,?,?,?)').run('ses_v2', null, '/work', t);
  const msg = writer.prepare('INSERT INTO session_message VALUES(?,?,?,?,?)');
  msg.run('u', 'ses_v2', 'user', t, JSON.stringify({ text: 'fix it' }));
  msg.run('a', 'ses_v2', 'assistant', t + 1000, JSON.stringify({ content: [{ type: 'text', text: 'ok' }, { type: 'tool', id: 'x', name: 'bash', state: {} }, { type: 'tool', id: 'y', name: 'task', state: {} }, { type: 'tool', id: 'z', name: 'read', state: {} }] }));
  msg.run('c1', 'ses_v2', 'compaction', t + 2000, JSON.stringify({ status: 'completed', reason: 'auto', summary: 'private summary' }));
  msg.run('c2', 'ses_v2', 'compaction', t + 3000, JSON.stringify({ status: 'failed', reason: 'auto' }));
  msg.run('late', 'ses_v2', 'compaction', Date.UTC(2027, 1, 1), JSON.stringify({ status: 'completed' }));
  writer.prepare('INSERT INTO session VALUES(?,?,?,?)').run('ses_v1', null, '/legacy', t);
  writer.prepare('INSERT INTO message VALUES(?,?,?,?)').run('v1-a', 'ses_v1', t, JSON.stringify({ role: 'assistant', time: { created: t } }));
  const part = writer.prepare('INSERT INTO part VALUES(?,?,?)');
  part.run('p1', 'v1-a', JSON.stringify(tool('edit'))); part.run('p2', 'v1-a', JSON.stringify({ type: 'compaction', auto: false }));
  writer.close();
  const sessions = (await all(opencodeParser(root, ''))).sort((a, b) => a.id.localeCompare(b.id));
  assert.deepEqual(sessions.map(s => [s.id, ...counts(s)]), [['ses_json', 2, 1, 1], ['ses_v1', 1, 0, 1], ['ses_v2', 3, 1, 1]]);
}));

const session = (agent: string, extra: Partial<Session> = {}): Session => ({ agent, id: agent, start: new Date(2026, 1, 1, 10), end: new Date(2026, 1, 1, 11), activeMs: 3600000, inputTokens: 10, outputTokens: 5, models: {}, promptCount: 1, ...extra });

test('missing counts are not zero: unrecorded stats stay absent, mixed logs are labelled partial', () => {
  const none = computeStats([session('Aider')], 2026);
  assert.deepEqual([none.toolCalls, none.agentRuns, none.compactions, none.partialActivity], [undefined, undefined, undefined, undefined]);
  const full = computeStats([session('Claude Code', { toolCalls: 1200, agentRuns: 0, compactions: 3 })], 2026);
  assert.deepEqual([full.toolCalls, full.agentRuns, full.compactions, full.partialActivity], [1200, 0, 3, undefined]);
  const mixed = computeStats([session('Claude Code', { toolCalls: 40, agentRuns: 2, compactions: 1 }), session('Gemini CLI', { toolCalls: 2 }), session('Aider')], 2026);
  assert.deepEqual([mixed.toolCalls, mixed.agentRuns, mixed.compactions], [42, 2, 1]);
  assert.deepEqual(mixed.partialActivity, ['toolCalls', 'agentRuns', 'compactions']);
  assert.deepEqual(computeStats([session('Claude Code', { toolCalls: 4, agentRuns: 0, compactions: 0 }), session('Gemini CLI', { toolCalls: 2 })], 2026).partialActivity, ['agentRuns', 'compactions']);
});

test('shares: older payloads stay valid, new fields are whole numbers only', async () => {
  const old = JSON.parse(JSON.stringify(computeStats(await importSessions('test/fixtures/demo.json'), 2026)));
  for (const key of ['toolCalls', 'agentRuns', 'compactions', 'partialActivity']) delete old[key];
  assert.equal('toolCalls' in old || 'partialActivity' in old, false);
  assert.equal(validStats(old), true);
  const next = { ...old, toolCalls: 42, agentRuns: 2, compactions: 1, partialActivity: ['agentRuns'] };
  assert.equal(validStats(next), true);
  for (const bad of [{ toolCalls: '42' }, { toolCalls: 1.5 }, { compactions: -1 }, { agentRuns: { path: '/private' } }, { partialActivity: [] }, { partialActivity: ['tokens'] }, { partialActivity: ['agentRuns', 'agentRuns'] }, { agentRuns: undefined }, { toolNames: ['Bash'] }]) assert.equal(validStats({ ...next, ...bad }), false, JSON.stringify(bad));
});

test('pages show recorded counts with partial labels and hide the section when nothing was recorded', async () => {
  const mixed = computeStats([session('Claude Code', { toolCalls: 12400, agentRuns: 1, compactions: 3 }), session('Aider')], 2026);
  for (const html of [localPage(mixed), await publishedPage(mixed, 'abcdefghij', 'https://wrapped.test').text()]) {
    assert.match(html, /<strong>12\.4K<\/strong><span class="label">Tool calls \/ partial logs<\/span>/);
    assert.match(html, /<strong>1<\/strong><span class="label">Agent run \/ partial logs<\/span>/);
    assert.match(html, /<strong>3<\/strong><span class="label">Context compactions \/ partial logs<\/span>/);
    assert.match(html, /missing counts are not zero/);
  }
  const toolsOnly = localPage(computeStats([session('Gemini CLI', { toolCalls: 7 })], 2026));
  assert.match(toolsOnly, /<strong>7<\/strong><span class="label">Tool calls<\/span>/);
  assert.doesNotMatch(toolsOnly, /Agent run|Context compaction|partial logs|missing counts/);
  const none = computeStats([session('Aider')], 2026);
  assert.doesNotMatch(localPage(none), /delegation-title/);
});
