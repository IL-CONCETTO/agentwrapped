import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import Database from 'better-sqlite3';
import { agentLogo } from '../src/agent-logos.js';
import { CLINE_EXTENSION, KILO_EXTENSION, clineParser, clineRoots, clineSessionRoots, kiloParser, kiloRoots } from '../src/parsers/cline.js';
import { opencodeParser } from '../src/parsers/opencode.js';
import { copilotParser } from '../src/parsers/copilot.js';
import { cursorDatabases, cursorParser } from '../src/parsers/cursor.js';
import { registry } from '../src/parsers/index.js';
import { computeStats } from '../src/stats.js';
import type { Parser, Session } from '../src/types.js';

const all = async (parser: Parser): Promise<Session[]> => { const out: Session[] = []; for await (const s of parser.parse({ year: 2026 })) out.push(s); return out; };
async function put(root: string, file: string, data: unknown) { const p = path.join(root, file); await mkdir(path.dirname(p), { recursive: true }); await writeFile(p, typeof data === 'string' ? data : JSON.stringify(data)); }
const jsonl = (rows: unknown[]) => rows.map(row => JSON.stringify(row)).join('\n') + '\n';
async function temp<T>(run: (root: string) => Promise<T>): Promise<T> {
  const root = await mkdtemp(path.join(tmpdir(), 'wrapped-agents-'));
  try { return await run(root); } finally { await rm(root, { recursive: true, force: true }); }
}

test('Copilot CLI: prompts, sub-agent rows, cumulative shutdown totals, cache split and years', () => temp(async root => {
  const shutdown = (timestamp: string, input: number, output: number, cacheRead: number) => ({ type: 'session.shutdown', timestamp, data: { modelMetrics: { 'gpt-5': { usage: { inputTokens: input, outputTokens: output, cacheReadTokens: cacheRead } } } } });
  await put(root, 'session-state/one/events.jsonl', jsonl([
    { type: 'session.start', timestamp: '2026-03-01T10:00:00Z', data: { selectedModel: 'gpt-5', context: { cwd: '/home/fixture/work/secret-repo' } } },
    { type: 'user.message', timestamp: '2026-03-01T10:00:05Z', data: { content: 'fix the failing test' } },
    { type: 'user.message', timestamp: '2026-03-01T10:00:06Z', agentId: 'sub', data: { content: 'sub-agent task' } },
    { type: 'assistant.message', timestamp: '2026-03-01T10:01:00Z', data: { content: 'done' } },
    shutdown('2026-03-01T10:02:00Z', 1000, 100, 400),
    { type: 'session.resume', timestamp: '2026-03-02T09:00:00Z', data: {} },
    { type: 'user.message', timestamp: '2026-03-02T09:00:01Z', data: { content: 'now refactor it' } },
    shutdown('2026-03-02T09:05:00Z', 1500, 250, 500),
  ]) + 'not json\n');
  await put(root, 'session-state/open/events.jsonl', jsonl([
    { type: 'session.start', timestamp: '2026-04-01T10:00:00Z', data: { selectedModel: 'claude-sonnet-4.5' } },
    { type: 'user.message', timestamp: '2026-04-01T10:00:05Z', data: { content: 'hello' } },
  ]));
  await put(root, 'session-state/old/events.jsonl', jsonl([{ type: 'user.message', timestamp: '2025-04-01T10:00:05Z', data: { content: 'last year' } }, shutdown('2025-04-01T10:02:00Z', 9, 9, 0)]));
  const parser = copilotParser(root);
  assert.equal(await parser.detect(), true);
  const sessions = (await all(parser)).sort((a, b) => +a.start - +b.start);
  assert.equal(sessions.length, 2);
  const [one, open] = sessions;
  assert.equal(one!.promptCount, 2);
  assert.deepEqual([one!.inputTokens, one!.outputTokens, one!.cacheReadTokens], [1000, 250, 500]);
  assert.deepEqual(one!.models, { 'gpt-5': 1250 });
  assert.equal(one!.project, 'secret-repo');
  assert.equal(one!.tokensKnown, true);
  assert.equal(open!.tokensKnown, false);
  assert.deepEqual(open!.models, { 'claude-sonnet-4.5': 0 });
  assert.equal(parser.diagnostics!.skippedLines, 1);
  assert.equal(await copilotParser(path.join(root, 'missing')).detect(), false);
}));

test('Cline family: prompts, finished requests only, duplicate task ids and editor roots', () => temp(async root => {
  const request = (ts: number, text: unknown, modelId?: string) => ({ ts, type: 'say', say: 'api_req_started', text: typeof text === 'string' ? text : JSON.stringify(text), ...(modelId ? { modelInfo: { modelId } } : {}) });
  const t = Date.UTC(2026, 4, 5, 12);
  const task = [
    { ts: t, type: 'say', say: 'task', text: 'add a login page' },
    request(t + 1000, { request: 'private prompt', tokensIn: 100, tokensOut: 20, cacheWrites: 30, cacheReads: 400, cost: 0.1 }, 'claude-sonnet-4'),
    request(t + 2000, { request: 'still streaming' }, 'claude-sonnet-4'),
    request(t + 3000, '{broken'),
    { ts: t + 4000, type: 'ask', ask: 'followup', text: 'which framework?' },
    { ts: t + 5000, type: 'say', say: 'user_feedback', text: 'use react' },
    request(t + 6000, { tokensIn: 10, tokensOut: 5, cacheWrites: 0, cacheReads: 0 }),
    { type: 'say', say: 'text' },
  ];
  const a = path.join(root, 'a'), b = path.join(root, 'b');
  await put(a, 'task-1/ui_messages.json', task);
  await put(b, 'task-1/ui_messages.json', task);
  await put(b, 'task-old/ui_messages.json', [{ ts: Date.UTC(2025, 1, 1), type: 'say', say: 'task', text: 'old' }]);
  await put(b, 'task-bad/ui_messages.json', '{"not": "an array"}');
  const parser = clineParser('Roo Code', [a, b, path.join(root, 'missing')]);
  assert.equal(await parser.detect(), true);
  const sessions = await all(parser);
  assert.equal(sessions.length, 1);
  const s = sessions[0]!;
  assert.equal(s.agent, 'Roo Code');
  assert.equal(s.promptCount, 2);
  assert.deepEqual([s.inputTokens, s.outputTokens, s.cacheReadTokens], [140, 25, 400]);
  assert.deepEqual(s.models, { 'claude-sonnet-4': 150 });
  assert.equal(s.timeKnown, true);

  const mac = clineRoots(CLINE_EXTENSION, '/Users/x', {}, 'darwin');
  assert.ok(mac.includes(path.join('/Users/x', 'Library', 'Application Support', 'Windsurf', 'User', 'globalStorage', 'saoudrizwan.claude-dev', 'tasks')));
  assert.ok(mac.includes(path.join('/Users/x', '.cline', 'data', 'tasks')));
  const linux = clineRoots(KILO_EXTENSION, '/home/x', {}, 'linux');
  assert.ok(linux.includes(path.join('/home/x', '.config', 'Cursor', 'User', 'globalStorage', 'kilocode.kilo-code', 'tasks')));
  assert.ok(!linux.some(p => p.includes('.cline')));
}));

test('Roo Code and Kilo Code open a task with a text row; later text rows are not prompts', () => temp(async root => {
  const t = Date.UTC(2026, 4, 5, 12);
  await put(root, 'task-1/ui_messages.json', [{ ts: t, type: 'say', say: 'text', text: 'add a login page' }, { ts: t + 1000, type: 'say', say: 'text', text: 'Sure, starting.' }]);
  const sessions = await all(clineParser('Roo Code', [root]));
  assert.equal(sessions[0]!.promptCount, 1);
}));

test('Cline CLI sessions: typed turns, tool results, cache split and sub-agent files', () => temp(async root => {
  const t = Date.UTC(2026, 6, 1, 8), sessions = path.join(root, 'sessions');
  const transcript = { messages: [
    { role: 'user', ts: t, content: [{ type: 'text', text: 'fix the build' }] },
    { role: 'assistant', ts: t + 1000, modelInfo: { id: 'claude-sonnet-4-5', provider: 'anthropic' }, metrics: { inputTokens: 1000, outputTokens: 50, cacheReadTokens: 600, cacheWriteTokens: 100 } },
    { role: 'user', ts: t + 2000, content: [{ type: 'tool_result', content: 'ok' }] },
    { role: 'assistant', timestamp: new Date(t + 3000).toISOString(), modelInfo: { id: 'unknown' }, content: 'still streaming' },
    { role: 'user', ts: t + 4000, content: 'thanks' },
    { role: 'system', ts: t + 5000 },
  ] };
  await put(sessions, 'cli-a/cli-a.messages.json', transcript);
  await put(sessions, 'cli-a/helper.messages.json', transcript);
  await put(sessions, 'cli-b/cli-b.messages.json', '{broken');
  const parser = clineParser('Cline', [], [sessions]);
  assert.equal(await parser.detect(), true);
  const found = await all(parser);
  assert.equal(found.length, 1);
  const s = found[0]!;
  assert.equal(s.promptCount, 2);
  assert.deepEqual([s.inputTokens, s.outputTokens, s.cacheReadTokens], [400, 50, 600]);
  assert.deepEqual(s.models, { 'claude-sonnet-4-5': 450 });
  assert.equal(parser.diagnostics!.unreadableFiles, 1);
  assert.deepEqual(clineSessionRoots('/home/x', {}), [path.join('/home/x', '.cline', 'data', 'sessions'), path.join('/home/x', '.cline', 'sessions')]);
}));

test('Kilo Code: legacy task files and the kilo.db store count as one agent', () => temp(async root => {
  const t = Date.UTC(2026, 7, 1, 8), data = path.join(root, 'kilo'), tasks = path.join(root, 'tasks');
  await put(tasks, 'task-1/ui_messages.json', [{ ts: t, type: 'say', say: 'text', text: 'legacy task' }]);
  await mkdir(data, { recursive: true });
  const db = new Database(path.join(data, 'kilo.db'));
  db.exec('CREATE TABLE session (id TEXT PRIMARY KEY, parent_id TEXT, directory TEXT, time_created INTEGER); CREATE TABLE message (id TEXT PRIMARY KEY, session_id TEXT, time_created INTEGER, data TEXT); CREATE TABLE part (id TEXT PRIMARY KEY, message_id TEXT, data TEXT)');
  db.prepare('INSERT INTO session VALUES (?, NULL, ?, ?)').run('ses_1', '/home/fixture/app', t);
  const message = db.prepare('INSERT INTO message VALUES (?, ?, ?, ?)');
  message.run('msg_1', 'ses_1', t, JSON.stringify({ role: 'user', time: { created: t } }));
  db.prepare('INSERT INTO part VALUES (?, ?, ?)').run('prt_1', 'msg_1', JSON.stringify({ type: 'text', text: 'add tests' }));
  message.run('msg_2', 'ses_1', t + 1000, JSON.stringify({ role: 'assistant', modelID: 'gpt-5', time: { created: t + 1000 }, tokens: { input: 200, output: 30, cache: { read: 70, write: 0 } } }));
  db.close();
  const parser = kiloParser(clineParser('Kilo Code', [tasks]), opencodeParser(data, undefined, { name: 'Kilo Code', database: 'kilo' }));
  assert.equal(await parser.detect(), true);
  const found = (await all(parser)).sort((a, b) => a.id.localeCompare(b.id));
  assert.deepEqual(found.map(s => [s.agent, s.id, s.promptCount]), [['Kilo Code', 'ses_1', 1], ['Kilo Code', 'task-1', 1]]);
  assert.deepEqual([found[0]!.inputTokens, found[0]!.outputTokens, found[0]!.cacheReadTokens], [200, 30, 70]);
  assert.deepEqual(kiloRoots('/home/x', {}), [path.join('/home/x', '.local', 'share', 'kilo')]);
  assert.deepEqual(await all(opencodeParser(data)), []);
  process.env.OPENCODE_DB = path.join(root, 'elsewhere.db');
  process.env.KILO_DATA_DIR = data;
  try { assert.deepEqual((await all(kiloParser(clineParser('Kilo Code', [])))).map(s => s.id), ['ses_1']); }
  finally { delete process.env.OPENCODE_DB; delete process.env.KILO_DATA_DIR; }
}));

test('Cursor: chats from the state database, inline and per-bubble layouts, zero counters stay unknown', () => temp(async root => {
  const file = path.join(root, 'state.vscdb'), db = new Database(file);
  db.exec('CREATE TABLE cursorDiskKV (key TEXT UNIQUE ON CONFLICT REPLACE, value BLOB)');
  const set = db.prepare('INSERT INTO cursorDiskKV VALUES (?, ?)'), t = Date.UTC(2026, 5, 1, 9);
  set.run('composerData:new', JSON.stringify({ composerId: 'new', createdAt: t, fullConversationHeadersOnly: [{ bubbleId: 'u1', type: 1 }] }));
  set.run('bubbleId:new:u1', JSON.stringify({ type: 1, text: 'write a parser', createdAt: new Date(t).toISOString(), tokenCount: { inputTokens: 0, outputTokens: 0 } }));
  set.run('bubbleId:new:a1', JSON.stringify({ type: 2, text: 'ok', createdAt: new Date(t + 60_000).toISOString(), modelInfo: { modelName: 'claude-4-sonnet' }, tokenCount: { inputTokens: 900, outputTokens: 100 } }));
  set.run('bubbleId:new:a2', JSON.stringify({ type: 2, text: 'more', modelInfo: { modelName: 'default' }, tokenCount: { inputTokens: 0, outputTokens: 0 } }));
  set.run('bubbleId:newer:u1', JSON.stringify({ type: 1, text: 'belongs to another chat', createdAt: new Date(t).toISOString() }));
  set.run('bubbleId:new:bad', '{broken');
  set.run('composerData:legacy', JSON.stringify({ createdAt: t + 86_400_000, conversation: [{ type: 1, text: 'explain this' }, { type: 2, text: 'sure', tokenCount: { inputTokens: 0, outputTokens: 0 } }] }));
  set.run('composerData:mixed', JSON.stringify({ composerId: 'mixed', createdAt: t + 172_800_000, conversation: [{ type: 1, text: 'start', createdAt: t + 172_800_000 }, { type: 2, text: 'ok', createdAt: t + 172_860_000 }, { type: 1, text: 'undated follow-up' }, { type: 2, text: 'ok', createdAt: t + 172_920_000 }] }));
  set.run('composerData:empty', JSON.stringify({ createdAt: t, conversation: [] }));
  set.run('composerData:old', JSON.stringify({ createdAt: Date.UTC(2025, 1, 1), conversation: [{ type: 1, text: 'last year' }] }));
  set.run('composerData:deleted', null);
  db.close();
  const parser = cursorParser([file, path.join(root, 'missing.vscdb')]);
  assert.equal(await parser.detect(), true);
  const sessions = (await all(parser)).sort((a, b) => +a.start - +b.start);
  assert.deepEqual(sessions.map(s => s.id), ['new', 'legacy', 'mixed']);
  const [modern, legacy, mixed] = sessions;
  assert.equal(modern!.events![0]!.prompt, true);
  assert.deepEqual([mixed!.promptCount, mixed!.events!.some(e => e.prompt)], [2, false]);
  assert.equal(modern!.promptCount, 1);
  assert.deepEqual([modern!.inputTokens, modern!.outputTokens, modern!.tokensKnown], [900, 100, true]);
  assert.deepEqual(modern!.models, { 'claude-4-sonnet': 1000 });
  assert.equal(modern!.timeKnown, true);
  assert.deepEqual([legacy!.promptCount, legacy!.tokensKnown, legacy!.timeKnown], [1, false, false]);
  assert.equal(parser.diagnostics!.skippedLines, 1);

  await put(root, 'other.vscdb', 'not a database');
  const broken = cursorParser([path.join(root, 'other.vscdb')]);
  assert.deepEqual(await all(broken), []);
  assert.equal(broken.diagnostics!.unreadableFiles, 1);
  assert.deepEqual(cursorDatabases('C:\\Users\\x', { APPDATA: 'C:\\Users\\x\\AppData\\Roaming' }, 'win32'), [path.join('C:\\Users\\x\\AppData\\Roaming', 'Cursor', 'User', 'globalStorage', 'state.vscdb')]);
}));

test('new readers are registered, have bundled logos and keep prompts and paths out of public stats', () => temp(async root => {
  const names = registry().map(parser => parser.name);
  for (const name of ['Copilot CLI', 'Cline', 'Roo Code', 'Kilo Code', 'Cursor']) { assert.ok(names.includes(name), name); assert.match(agentLogo(name) ?? '', /^<svg /); }
  await put(root, 'session-state/one/events.jsonl', jsonl([
    { type: 'session.start', timestamp: '2026-03-01T10:00:00Z', data: { context: { cwd: '/home/fixture/work/secret-repo' } } },
    { type: 'user.message', timestamp: '2026-03-01T10:00:05Z', data: { content: 'my private prompt text' } },
  ]));
  const stats = JSON.stringify(computeStats(await all(copilotParser(root)), 2026));
  assert.match(stats, /Copilot CLI/);
  assert.doesNotMatch(stats, /private prompt|\/home\/fixture/);
}));
