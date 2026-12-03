import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import Database from 'better-sqlite3';
import { geminiParser } from '../src/parsers/gemini.js';
import { opencodeParser, opencodeRoots } from '../src/parsers/opencode.js';
import { computeStats, activeTime } from '../src/stats.js';
import type { Parser, Session } from '../src/types.js';

const all = async (parser: Parser): Promise<Session[]> => { const out: Session[] = []; for await (const s of parser.parse({ year: 2026 })) out.push(s); return out; };
async function put(root: string, file: string, data: unknown) { const p = path.join(root, file); await mkdir(path.dirname(p), { recursive: true }); await writeFile(p, typeof data === 'string' ? data : JSON.stringify(data)); }

test('Gemini JSON/JSONL: snapshots, cache/thoughts, rewinds, patches, years and background sessions', async () => {
  const root = await mkdtemp(path.join(tmpdir(), 'wrapped-gemini-'));
  try {
    const legacy = await readFile('test/fixtures/gemini.json', 'utf8');
    await put(root, 'tmp/one/chats/session-legacy.json', legacy);
    await put(root, 'tmp/one/chats/session-copy.json', legacy);
    await put(root, 'tmp/two/chats/session-modern.jsonl', await readFile('test/fixtures/gemini-recording.jsonl', 'utf8'));
    await put(root, 'tmp/two/.project_root', 'C:\\Users\\fixture\\work\\modern-project');
    await put(root, 'tmp/two/chats/session-old-copy.json', { ...JSON.parse(legacy), sessionId: 'gemini-modern' });
    await put(root, 'tmp/one/chats/session-subagent.json', { ...JSON.parse(legacy), sessionId: 'background', kind: 'subagent' });
    await put(root, 'tmp/one/chats/parent/session-nested.json', { ...JSON.parse(legacy), sessionId: 'nested' });
    const parser = geminiParser(root); assert.equal(await parser.detect(), true);
    const sessions = (await all(parser)).sort((a, b) => a.id.localeCompare(b.id));
    assert.equal(sessions.length, 2);
    const [old, modern] = sessions;
    assert.deepEqual([old!.promptCount, old!.inputTokens, old!.outputTokens, old!.cacheReadTokens, old!.project, old!.topicHint], [1, 90, 25, 30, 'gemini-work', 'new feature']);
    assert.equal(activeTime(old!.events!.map(e => e.timestamp)), 600000);
    assert.deepEqual([modern!.promptCount, modern!.inputTokens, modern!.outputTokens, modern!.cacheReadTokens, modern!.project, modern!.topicHint], [1, 140, 38, 110, 'modern-project', 'tests']);
    assert.equal(parser.diagnostics!.skippedLines, 1);
    const stats = computeStats(sessions, 2026);
    assert.deepEqual(stats.agentSplit.map(s => s.name), ['Gemini CLI']);
    assert.deepEqual(stats.modelSplit.map(s => s.name), ['Gemini']);
    assert.doesNotMatch(JSON.stringify(stats), /fixture|modern-project|gemini-work|system-reminder|sessionId/);
  } finally { await rm(root, { recursive: true, force: true }); }
});

test('Gemini checkpoint replaces history and a rewind to a missing ID clears it', async () => {
  const root = await mkdtemp(path.join(tmpdir(), 'wrapped-gemini-checkpoint-'));
  try {
    await put(root, 'tmp/one/chats/session-checkpoint.jsonl', [
      { sessionId: 'checkpoint', startTime: '2026-06-01T12:00:00Z' },
      { id: 'discard', type: 'user', timestamp: '2026-06-01T12:00:00Z', content: 'fix wrong' },
      { $rewindTo: 'missing' },
      { $set: { messages: [{ id: 'kept', type: 'user', timestamp: '2026-06-01T12:10:00Z', content: 'deploy app' }] } },
    ].map(v => JSON.stringify(v)).join('\n'));
    const sessions = await all(geminiParser(root));
    assert.deepEqual([sessions[0]!.promptCount, sessions[0]!.topicHint, sessions[0]!.timeKnown, sessions[0]!.tokensKnown], [1, 'config/devops', false, false]);
  } finally { await rm(root, { recursive: true, force: true }); }
});

test('OpenCode legacy JSON: top-level sessions, Windows basenames, synthetic parts and recorded tokens', async () => {
  const root = await mkdtemp(path.join(tmpdir(), 'wrapped-opencode-json-'));
  try {
    const t = Date.UTC(2026, 5, 1, 12);
    await put(root, 'storage/session/project/ses_main.json', { id: 'ses_main', directory: 'C:\\work\\opencode-project', time: { created: t } });
    await put(root, 'storage/session/project/ses_child.json', { id: 'ses_child', parentID: 'ses_main', time: { created: t } });
    await put(root, 'storage/session/project/ses_escape.json', { id: '../../outside', time: { created: t } });
    await put(root, 'storage/message/ses_main/m1.json', { id: 'm1', role: 'user', time: { created: t } });
    await put(root, 'storage/part/m1/p1.json', { type: 'text', text: 'error injected', synthetic: true });
    await put(root, 'storage/message/ses_main/m2.json', { id: 'm2', role: 'user', time: { created: t + 60000 } });
    await put(root, 'storage/part/m2/p1.json', { type: 'text', text: 'add prefix support' });
    await put(root, 'storage/message/ses_main/m3.json', { id: 'm3', role: 'assistant', time: { created: t + 120000, completed: t + 600000 }, modelID: 'claude-sonnet-4', tokens: { input: 100, output: 20, reasoning: 5, cache: { read: 300, write: 40 } } });
    const parser = opencodeParser(root, ''); assert.equal(await parser.detect(), true);
    const sessions = await all(parser); assert.equal(sessions.length, 1);
    const s = sessions[0]!;
    assert.deepEqual([s.promptCount, s.inputTokens, s.outputTokens, s.cacheReadTokens, s.project, s.topicHint], [1, 140, 25, 300, 'opencode-project', 'new feature']);
    assert.equal(activeTime(s.events!.map(e => e.timestamp)), 9 * 60000);
  } finally { await rm(root, { recursive: true, force: true }); }
});

test('OpenCode SQLite v1/v2: committed WAL, migration dedupe, subagents, years and read-only files', async () => {
  const root = await mkdtemp(path.join(tmpdir(), 'wrapped-opencode-db-'));
  const file = path.join(root, 'opencode.db'), writer = new Database(file);
  try {
    writer.pragma('journal_mode=WAL');
    writer.exec('CREATE TABLE session_v2(id TEXT PRIMARY KEY,parent_id TEXT,directory TEXT,time_created INTEGER); CREATE TABLE session_message(id TEXT PRIMARY KEY,session_id TEXT,type TEXT,time_created INTEGER,data TEXT); CREATE TABLE session(id TEXT PRIMARY KEY,parent_id TEXT,directory TEXT,time_created INTEGER); CREATE TABLE message(id TEXT PRIMARY KEY,session_id TEXT,time_created INTEGER,data TEXT); CREATE TABLE part(id TEXT PRIMARY KEY,message_id TEXT,data TEXT)');
    const t = Date.UTC(2026, 5, 1, 12), meta = writer.prepare('INSERT INTO session_v2 VALUES(?,?,?,?)'), msg = writer.prepare('INSERT INTO session_message VALUES(?,?,?,?,?)');
    meta.run('ses_shared', null, 'C:/work/sql-project', t); meta.run('ses_child', 'ses_shared', 'C:/work/sql-project', t);
    msg.run('u', 'ses_shared', 'user', t, JSON.stringify({ text: 'fix the prefix bug' }));
    msg.run('bad', 'ses_shared', 'assistant', t + 1000, '{bad');
    msg.run('a', 'ses_shared', 'assistant', t + 60000, JSON.stringify({ time: { created: t + 60000, completed: t + 600000 }, model: { id: 'gpt-5' }, tokens: { input: 100, output: 30, reasoning: 5, cache: { read: 300, write: 20 } } }));
    msg.run('next-year', 'ses_shared', 'assistant', Date.UTC(2027, 5, 1), JSON.stringify({ model: { id: 'gpt-5' }, tokens: { input: 9999, output: 9999 } }));
    writer.prepare('INSERT INTO session VALUES(?,?,?,?)').run('ses_shared', null, '/old-project', t);
    writer.prepare('INSERT INTO session VALUES(?,?,?,?)').run('ses_v1', null, '/legacy-project', t);
    const oldMsg = writer.prepare('INSERT INTO message VALUES(?,?,?,?)');
    oldMsg.run('v1-u', 'ses_v1', t, JSON.stringify({ role: 'user', time: { created: t } }));
    oldMsg.run('v1-a', 'ses_v1', t + 60000, JSON.stringify({ role: 'assistant', time: { created: t + 60000 }, modelID: 'gemini-2.5-pro', tokens: { input: 40, output: 20, reasoning: 2, cache: { read: 10, write: 5 } } }));
    writer.prepare('INSERT INTO part VALUES(?,?,?)').run('p1', 'v1-u', JSON.stringify({ type: 'text', text: 'test coverage' }));
    await put(root, 'storage/session/project/ses_shared.json', { id: 'ses_shared', time: { created: t } });
    const before = await readFile(file), wal = await readFile(`${file}-wal`);
    const parser = opencodeParser(root, ''); assert.equal(await parser.detect(), true);
    const sessions = (await all(parser)).sort((a, b) => a.id.localeCompare(b.id));
    assert.equal(sessions.length, 2);
    assert.deepEqual(sessions.map(s => [s.id, s.promptCount, s.inputTokens, s.outputTokens, s.cacheReadTokens, s.topicHint]), [['ses_shared', 1, 120, 35, 300, 'bug fix'], ['ses_v1', 1, 45, 22, 10, 'tests']]);
    assert.deepEqual(await readFile(file), before); assert.deepEqual(await readFile(`${file}-wal`), wal);
    assert.equal(parser.diagnostics!.skippedLines, 1); assert.equal(parser.diagnostics!.unreadableFiles, 0);
  } finally { writer.close(); await rm(root, { recursive: true, force: true }); }
});

test('OpenCode honors data/db overrides, detects corrupt files without exposing paths, and allows missing installs', async () => {
  const root = await mkdtemp(path.join(tmpdir(), 'wrapped-opencode-paths-'));
  try {
    assert.deepEqual(opencodeRoots('/home/fixture', { XDG_DATA_HOME: '/custom-data', APPDATA: '/roaming' }, 'win32'), ['/custom-data/opencode', '/roaming/opencode']);
    assert.equal(await opencodeParser(root, '').detect(), false);
    assert.equal(await geminiParser(root).detect(), false);
    await put(root, 'custom.db', 'not SQLite');
    const parser = opencodeParser(root, 'custom.db'); assert.equal(await parser.detect(), true);
    assert.deepEqual(await all(parser), []); assert.equal(parser.diagnostics!.unreadableFiles, 1);
  } finally { await rm(root, { recursive: true, force: true }); }
});

test('named Gemini/OpenCode responses count model discoveries even when token usage is absent', async () => {
  const root = await mkdtemp(path.join(tmpdir(), 'wrapped-model-observations-'));
  try {
    const t = Date.UTC(2026, 5, 1, 12);
    await put(root, 'tmp/project/chats/session-model.json', { sessionId: 'gemini-model', startTime: new Date(t).toISOString(), messages: [
      { id: 'u', type: 'user', timestamp: new Date(t).toISOString(), content: 'build a feature' },
      { id: 'a', type: 'gemini', timestamp: new Date(t + 60000).toISOString(), model: 'gemini-2.5-pro', content: 'done' },
    ] });
    const db = new Database(path.join(root, 'opencode.db'));
    db.exec('CREATE TABLE session_v2(id TEXT,parent_id TEXT,directory TEXT,time_created INTEGER); CREATE TABLE session_message(id TEXT,session_id TEXT,type TEXT,time_created INTEGER,data TEXT)');
    db.prepare('INSERT INTO session_v2 VALUES(?,?,?,?)').run('ses_model', null, '/fixture', t);
    db.prepare('INSERT INTO session_message VALUES(?,?,?,?,?)').run('a', 'ses_model', 'assistant', t, JSON.stringify({ model: { id: 'gpt-5' } }));
    db.close();
    const stats = computeStats([...await all(geminiParser(root)), ...await all(opencodeParser(root, ''))], 2026);
    assert.equal(stats.modelsTried, 2);
    assert.equal(stats.totalTokens, undefined);
    assert.equal(stats.partialTokens, true);
    assert.deepEqual(stats.modelSplit, []);
    assert.ok(stats.coverage!.every(c => c.tokenRecords === 0));
  } finally { await rm(root, { recursive: true, force: true }); }
});
