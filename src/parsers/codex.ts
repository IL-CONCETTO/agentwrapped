import path from 'node:path';
import os from 'node:os';
import { categorize } from '../categories.js';
import { addTally, promptTally, replyTally } from '../phrases.js';
import type { Parser, Session } from '../types.js';
import { addEvent, addUsage, date, diagnostics, exists, jsonLines, newSession, num, setProject, textContent, walk } from './shared.js';

export function codexParser(root = process.env.CODEX_HOME ?? path.join(os.homedir(), '.codex')): Parser {
  const diag = diagnostics();
  return {
    name: 'Codex CLI', diagnostics: diag, detect: () => exists(path.join(root, 'sessions')),
    async *parse({ year }) {
      const sessions = new Map<string, Session>();
      for await (const file of walk(path.join(root, 'sessions'), n => n.endsWith('.jsonl'))) {
        let s: Session | undefined;
        let model = 'unknown';
        let totalIn = 0, totalOut = 0, totalCache = 0;
        let lastModels: Record<string, number> = {};
        const seen = new Set<string>();
        for await (const row of jsonLines(file, diag)) {
          const p = row.payload ?? {};
          if (row.type === 'session_meta') {
            const start = date(row.timestamp) ?? date(p.timestamp);
            if (!start) continue;
            const id = typeof p.id === 'string' ? p.id : file;
            s = newSession('Codex CLI', id, start);
            setProject(s, p.cwd);
            if (typeof p.model === 'string') model = p.model;
            continue;
          }
          const ts = date(row.timestamp);
          if (!ts) continue;
          if (!s) s = newSession('Codex CLI', file, ts);
          if (row.type === 'turn_context' && typeof p.model === 'string') model = p.model;
          const assistant = row.type === 'response_item' && (p.role === 'assistant' || p.type === 'reasoning') || row.type === 'event_msg' && p.type === 'agent_message';
          if (assistant && ts.getFullYear() === year && model !== 'unknown') lastModels[model] ??= 0;
          if (ts.getFullYear() === year && ['event_msg', 'response_item'].includes(row.type)) addEvent(s, ts, row.type === 'event_msg' && p.type === 'user_message');
          if (row.type === 'event_msg' && p.type === 'user_message' && ts.getFullYear() === year) {
            const text = textContent(p.message);
            const key = `${ts.toISOString()}:${text}`;
            if (!seen.has(key)) { seen.add(key); s.promptCount++; if (!s.topicHint) s.topicHint = categorize(text); s.manners = addTally(s.manners, promptTally(text)); }
          }
          // The same reply is also stored as a response_item; read it once.
          if (row.type === 'event_msg' && p.type === 'agent_message' && ts.getFullYear() === year) s.agreement = addTally(s.agreement, replyTally(textContent(p.message)));
          if (row.type === 'event_msg' && p.type === 'token_count') {
            const u = p.info?.total_token_usage;
            if (!u) continue;
            // Cumulative snapshots: only deltas since the preceding snapshot, never sum totals.
            const nextIn = num(u.input_tokens), nextOut = num(u.output_tokens), nextCache = num(u.cached_input_tokens);
            if (ts.getFullYear() === year) {
              const input = Math.max(0, nextIn - totalIn - Math.max(0, nextCache - totalCache));
              const output = Math.max(0, nextOut - totalOut);
              s.inputTokens += input; s.outputTokens += output;
              s.cacheReadTokens = (s.cacheReadTokens ?? 0) + Math.max(0, nextCache - totalCache);
              if (model !== 'unknown') { lastModels[model] = (lastModels[model] ?? 0) + input + output; addUsage(s, model, input, output, Math.max(0, nextCache - totalCache)); }
              s.tokensKnown = true;
            }
            totalIn = nextIn; totalOut = nextOut; totalCache = nextCache;
          }
        }
        if (s && s.events!.length) {
          s.start = s.events![0]!.timestamp; s.end = s.events!.at(-1)!.timestamp;
          s.models = lastModels;
          // Copied rollouts with the same metadata id represent the same session.
          if (!sessions.has(s.id)) sessions.set(s.id, s);
        }
      }
      const history = new Map<string, { count: number; hint?: string; manners?: Session['manners'] }>();
      const historyFile = path.join(root, 'history.jsonl');
      for await (const r of await exists(historyFile) ? jsonLines(historyFile, diag) : []) {
        const ts = typeof r.ts === 'number' ? new Date(r.ts * 1000) : date(r.timestamp);
        if (!ts || ts.getFullYear() !== year || typeof r.session_id !== 'string') continue;
        const h = history.get(r.session_id) ?? { count: 0 };
        h.count++; h.hint ??= categorize(typeof r.text === 'string' ? r.text : '');
        if (typeof r.text === 'string') h.manners = addTally(h.manners, promptTally(r.text));
        history.set(r.session_id, h);
      }
      for (const s of sessions.values()) {
        if (!s.promptCount && history.has(s.id)) {
          s.promptCount = history.get(s.id)!.count; s.topicHint = history.get(s.id)!.hint; s.manners = history.get(s.id)!.manners;
        }
        yield s;
      }
    },
  };
}
