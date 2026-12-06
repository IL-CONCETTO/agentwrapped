import path from 'node:path';
import os from 'node:os';
import { categorize } from '../categories.js';
import { addTally, promptTally, replyTally } from '../phrases.js';
import type { Parser, Session } from '../types.js';
import { addEvent, addUsage, diagnostics, exists, finishSession, jsonObject, milliseconds, newSession, num, setProject, walk } from './shared.js';

/** OpenCode uses XDG data on Windows too; older Windows installations may use AppData. */
export function opencodeRoots(home = os.homedir(), env: NodeJS.ProcessEnv = process.env, platform: NodeJS.Platform = process.platform): string[] {
  const roots = [path.join(env.XDG_DATA_HOME || path.join(home, '.local', 'share'), 'opencode')];
  if (platform === 'win32') for (const base of [env.APPDATA, env.LOCALAPPDATA]) if (base) roots.push(path.join(base, 'opencode'));
  return [...new Set(roots)];
}
const safeID = (id: unknown): id is string => typeof id === 'string' && /^[\w-]{1,200}$/.test(id);
const partsText = (parts: any[]): string | undefined => {
  const text = parts.filter(p => p?.type === 'text' && !p.synthetic && !p.ignored).map(p => typeof p.text === 'string' ? p.text : '').join(' ');
  return !text && parts.some(p => p?.synthetic) ? undefined : text;
};

/** Read-only SQLite v1/v2 plus pre-SQLite storage/{session,message,part} JSON. */
/** `fork` reads a tool that kept OpenCode's storage under its own name, such as Kilo's `kilo.db`. */
export function opencodeParser(roots: string | string[] = opencodeRoots(), override = process.env.OPENCODE_DB, fork?: { name: string; database: string }): Parser {
  const name = fork?.name ?? 'OpenCode', database = fork ? new RegExp(`^${fork.database}(?:-[\\w.-]+)?\\.db$`) : /^opencode(?:-[\w.-]+)?\.db$/, primary = `${fork?.database ?? 'opencode'}.db`;
  const dirs = typeof roots === 'string' ? [roots] : roots, diag = diagnostics();
  const databases = async () => {
    if (override) return override === ':memory:' ? [] : [path.resolve(dirs[0]!, override)].filter(Boolean);
    const found: string[] = [];
    for (const root of dirs) for await (const file of walk(root, n => database.test(n), 0)) found.push(file);
    return found.sort((a, b) => Number(path.basename(b) === primary) - Number(path.basename(a) === primary) || a.localeCompare(b));
  };
  const session = (id: string, start: Date): Session => Object.assign(newSession(name, id, start), { toolCalls: 0, agentRuns: 0, compactions: 0 });
  const message = (s: Session, row: any, year: number, text?: string, parts: any[] = []) => {
    const role = row.role ?? row.type;
    if (!['user', 'assistant', 'compaction'].includes(role)) return;
    const ts = milliseconds(row.time?.created);
    if (!ts) { diag.skippedLines++; return; }
    if (ts.getFullYear() === year) {
      // v1 parts and v2 assistant content: `tool` (the sub-agent tool is `task`) and `compaction`; v2 also stores a compaction message.
      if (role === 'compaction' && row.status === 'completed') s.compactions!++;
      for (const part of [...parts, ...(Array.isArray(row.content) ? row.content : [])]) {
        if (part?.type === 'tool') { s.toolCalls!++; if ((part.tool ?? part.name) === 'task') s.agentRuns!++; }
        else if (part?.type === 'compaction') s.compactions!++;
      }
    }
    if (role === 'compaction') return;
    if (ts.getFullYear() === year) {
      if (role !== 'user' || text !== undefined) addEvent(s, ts, role === 'user');
      if (role === 'user' && text !== undefined) { s.promptCount++; s.topicHint ??= categorize(text); s.manners = addTally(s.manners, promptTally(text)); }
      if (role === 'assistant' && text !== undefined) s.agreement = addTally(s.agreement, replyTally(text));
      const model = role === 'assistant' ? row.modelID ?? row.model?.id : undefined;
      if (typeof model === 'string') s.models[model] ??= 0;
      if (role === 'assistant' && row.tokens && (typeof row.tokens.input === 'number' || typeof row.tokens.output === 'number')) {
        const t = row.tokens;
        const input = num(t.input) + num(t.cache?.write), output = num(t.output) + num(t.reasoning);
        s.inputTokens += input; s.outputTokens += output; s.cacheReadTokens = (s.cacheReadTokens ?? 0) + num(t.cache?.read); s.tokensKnown = true;
        if (typeof model === 'string') s.models[model] = (s.models[model] ?? 0) + input + output;
        addUsage(s, model, num(t.input), output, num(t.cache?.read), num(t.cache?.write));
      }
    }
    if (role === 'assistant') for (const value of [row.time?.firstToken, row.time?.streamed, row.time?.completed]) {
      const end = milliseconds(value); if (end?.getFullYear() === year) addEvent(s, end);
    }
  };
  const parseData = (source: unknown): any | undefined => {
    try { const row = JSON.parse(String(source)); if (row && typeof row === 'object' && !Array.isArray(row)) return row; } catch { /* Do not echo private JSON. */ }
    diag.skippedLines++;
  };
  return {
    name, diagnostics: diag,
    async detect() { return (await Promise.all(dirs.map(root => exists(path.join(root, 'storage', 'session'))))).some(Boolean) || (await Promise.all((await databases()).map(exists))).some(Boolean); },
    async *parse({ year }) {
      const seen = new Set<string>();
      for (const file of await databases()) {
        if (!await exists(file)) continue;
        let db: import('better-sqlite3').Database | undefined;
        try {
          const { default: Database } = await import('better-sqlite3');
          db = new Database(file, { readonly: true, fileMustExist: true, timeout: 1000 });
          db.exec('BEGIN'); // One consistent read snapshot, including any committed WAL records.
          const tables = new Set((db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all() as { name: string }[]).map(t => t.name));
          for (const version of [2, 1]) {
            const table = version === 2 ? 'session_v2' : 'session', messages = version === 2 ? 'session_message' : 'message';
            if (!tables.has(table) || !tables.has(messages)) continue;
            const readMessages = db.prepare(`SELECT * FROM ${messages} WHERE session_id = ? ORDER BY time_created, id`);
            const readParts = version === 1 && tables.has('part') ? db.prepare('SELECT data FROM part WHERE message_id = ? ORDER BY id') : undefined;
            for (const meta of db.prepare(`SELECT * FROM ${table} ORDER BY time_created, id`).iterate() as Iterable<any>) {
              if (seen.has(meta.id)) continue;
              seen.add(meta.id);
              const start = milliseconds(meta.time_created);
              if (!start || meta.parent_id) continue;
              const s = session(meta.id, start); setProject(s, meta.directory);
              for (const stored of readMessages.iterate(meta.id) as Iterable<any>) {
                const row = parseData(stored.data); if (!row) continue;
                row.type ??= stored.type; row.time ??= { created: stored.time_created };
                let text: string | undefined;
                const parts = readParts ? (readParts.all(stored.id) as { data: string }[]).map(p => parseData(p.data)).filter(Boolean) : [];
                if (version === 2) text = typeof row.text === 'string' ? row.text : (row.role ?? row.type) === 'user' ? '' : undefined;
                else text = partsText(parts);
                message(s, row, year, text, parts);
              }
              if (s.events!.length) { finishSession(s); yield s; }
            }
          }
        } catch { diag.unreadableFiles++; }
        finally { db?.close(); }
      }
      for (const root of dirs) for await (const file of walk(path.join(root, 'storage', 'session'), n => n.endsWith('.json'))) {
        const meta = await jsonObject(file, diag);
        if (!meta || !safeID(meta.id) || seen.has(meta.id)) continue;
        seen.add(meta.id);
        const start = milliseconds(meta.time?.created);
        if (!start || meta.parentID) continue;
        const s = session(meta.id, start); setProject(s, meta.directory);
        const rows: any[] = [];
        for await (const messageFile of walk(path.join(root, 'storage', 'message', meta.id), n => n.endsWith('.json'), 0)) {
          const row = await jsonObject(messageFile, diag); if (row && safeID(row.id)) rows.push(row);
        }
        rows.sort((a, b) => num(a.time?.created) - num(b.time?.created) || a.id.localeCompare(b.id));
        for (const row of rows) {
          const parts: any[] = [];
          const files: string[] = [];
          for await (const partFile of walk(path.join(root, 'storage', 'part', row.id), n => n.endsWith('.json'), 0)) files.push(partFile);
          for (const partFile of files.sort()) { const part = await jsonObject(partFile, diag); if (part) parts.push(part); }
          message(s, row, year, row.role === 'user' || row.role === 'assistant' ? partsText(parts) : undefined, parts);
        }
        if (s.events!.length) { finishSession(s); yield s; }
      }
    },
  };
}
