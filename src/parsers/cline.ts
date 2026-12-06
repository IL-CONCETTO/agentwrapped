import path from 'node:path';
import os from 'node:os';
import { readFile } from 'node:fs/promises';
import { categorize } from '../categories.js';
import { addTally, promptTally, replyTally } from '../phrases.js';
import type { Parser } from '../types.js';
import { opencodeParser } from './opencode.js';
import { addEvent, addUsage, date, diagnostics, editorDataRoots, exists, finishSession, milliseconds, newSession, num, walk } from './shared.js';

const EDITORS = ['Code', 'Code - Insiders', 'VSCodium', 'Cursor', 'Windsurf'];
/** Cline and its forks share one task layout: `<globalStorage>/<extension>/tasks/<task>/ui_messages.json`. */
export const CLINE_EXTENSION = 'saoudrizwan.claude-dev', ROO_EXTENSION = 'rooveterinaryinc.roo-cline', KILO_EXTENSION = 'kilocode.kilo-code';
const clineHome = (home: string, env: NodeJS.ProcessEnv) => env.CLINE_DIR || path.join(home, '.cline');

export function clineRoots(extension: string, home = os.homedir(), env: NodeJS.ProcessEnv = process.env, platform: NodeJS.Platform = process.platform): string[] {
  const roots = editorDataRoots(home, env, platform).flatMap(base => EDITORS.map(editor => path.join(base, editor, 'User', 'globalStorage', extension, 'tasks')));
  // Older Cline CLI releases keep the same task files outside any editor.
  if (extension === CLINE_EXTENSION) roots.push(path.join(clineHome(home, env), 'data', 'tasks'));
  return roots;
}
/** Current Cline CLI: `<session>/<session>.messages.json`; other files in the folder are its sub-agents. */
export const clineSessionRoots = (home = os.homedir(), env: NodeJS.ProcessEnv = process.env): string[] =>
  [path.join(clineHome(home, env), 'data', 'sessions'), path.join(clineHome(home, env), 'sessions')];
const epoch = (m: any): Date | undefined => typeof m?.ts === 'number' ? milliseconds(m.ts) : date(m?.timestamp);
/** A person's turn: plain text, not a tool result sent back under the user role. */
const typedText = (content: unknown): string | undefined => {
  if (typeof content === 'string') return content;
  if (!Array.isArray(content) || content.some(block => block?.type === 'tool_result')) return undefined;
  const text = content.filter(block => block?.type === 'text' && typeof block.text === 'string').map(block => block.text).join(' ');
  return text || undefined;
};

export function clineParser(name: string, roots: string[], sessionRoots: string[] = []): Parser {
  const diag = diagnostics();
  return {
    name, diagnostics: diag,
    async detect() { return (await Promise.all([...roots, ...sessionRoots].map(exists))).some(Boolean); },
    async *parse({ year }) {
      const seen = new Set<string>();
      for (const root of roots) for await (const file of walk(root, n => n === 'ui_messages.json', 1)) {
        const id = path.basename(path.dirname(file));
        if (seen.has(id)) continue;
        seen.add(id);
        let messages: unknown;
        try { messages = JSON.parse(await readFile(file, 'utf8')); } catch { diag.unreadableFiles++; continue; }
        if (!Array.isArray(messages)) { diag.skippedLines++; continue; }
        const s = newSession(name, id, new Date(NaN));
        for (const [index, m] of messages.entries()) {
          const ts = typeof m?.ts === 'number' ? milliseconds(m.ts) : undefined;
          if (!ts || !['say', 'ask'].includes(m.type)) { diag.skippedLines++; continue; }
          if (!Number.isFinite(+s.start)) s.start = s.end = ts;
          if (ts.getFullYear() !== year) continue;
          // Cline opens a task with `task`; Roo Code and Kilo Code open it with a plain `text` row.
          const prompt = m.type === 'say' && (m.say === 'task' || m.say === 'user_feedback' || (index === 0 && m.say === 'text'));
          addEvent(s, ts, prompt);
          if (m.type !== 'say') continue;
          if (prompt) { s.promptCount++; if (typeof m.text === 'string') { s.topicHint ??= categorize(m.text); s.manners = addTally(s.manners, promptTally(m.text)); } }
          else if (m.say === 'text' && !m.partial && typeof m.text === 'string') s.agreement = addTally(s.agreement, replyTally(m.text));
          const model = m.modelInfo?.modelId;
          if (typeof model === 'string' && model) s.models[model] ??= 0;
          if (m.say !== 'api_req_started' || typeof m.text !== 'string') continue;
          let request: any;
          try { request = JSON.parse(m.text); } catch { diag.skippedLines++; continue; }
          // An unfinished request has no counters yet; that is unknown usage, not zero.
          if (typeof request?.tokensIn !== 'number' || typeof request.tokensOut !== 'number') continue;
          const input = num(request.tokensIn) + num(request.cacheWrites), output = num(request.tokensOut);
          s.inputTokens += input; s.outputTokens += output; s.cacheReadTokens = (s.cacheReadTokens ?? 0) + num(request.cacheReads); s.tokensKnown = true;
          if (typeof model === 'string' && model) s.models[model] = (s.models[model] ?? 0) + input + output;
          addUsage(s, model, num(request.tokensIn), output, num(request.cacheReads), num(request.cacheWrites));
        }
        if (s.events!.length) { finishSession(s); yield s; }
      }
      for (const root of sessionRoots) for await (const file of walk(root, n => n.endsWith('.messages.json'), 1)) {
        const id = path.basename(path.dirname(file));
        if (path.basename(file) !== `${id}.messages.json` || seen.has(id)) continue;
        seen.add(id);
        let messages: unknown;
        try { messages = JSON.parse(await readFile(file, 'utf8'))?.messages; } catch { diag.unreadableFiles++; continue; }
        if (!Array.isArray(messages)) { diag.skippedLines++; continue; }
        const s = newSession(name, id, new Date(NaN));
        for (const m of messages) {
          const ts = epoch(m);
          if (!ts || !['user', 'assistant'].includes(m.role)) { diag.skippedLines++; continue; }
          if (!Number.isFinite(+s.start)) s.start = s.end = ts;
          if (ts.getFullYear() !== year) continue;
          const text = m.role === 'user' ? typedText(m.content) : undefined;
          addEvent(s, ts, text !== undefined);
          if (m.role === 'user') { if (text !== undefined) { s.promptCount++; s.topicHint ??= categorize(text); s.manners = addTally(s.manners, promptTally(text)); } continue; }
          s.agreement = addTally(s.agreement, replyTally(typedText(m.content) ?? ''));
          const model = m.modelInfo?.id, named = typeof model === 'string' && model && model.toLowerCase() !== 'unknown', u = m.metrics;
          if (named) s.models[model] ??= 0;
          if (typeof u?.inputTokens !== 'number' || typeof u.outputTokens !== 'number') continue;
          // inputTokens include cache reads here; report those separately like every other reader.
          const input = Math.max(0, num(u.inputTokens) - num(u.cacheReadTokens)), output = num(u.outputTokens);
          s.inputTokens += input; s.outputTokens += output; s.cacheReadTokens = (s.cacheReadTokens ?? 0) + num(u.cacheReadTokens); s.tokensKnown = true;
          if (named) {
            s.models[model] = (s.models[model] ?? 0) + input + output;
            const cacheWrite = Math.min(input, num(u.cacheWriteTokens));
            addUsage(s, model, input - cacheWrite, output, num(u.cacheReadTokens), cacheWrite);
          }
        }
        if (s.events!.length) { finishSession(s); yield s; }
      }
    },
  };
}
/** Keeps `OPENCODE_DB`, which selects OpenCode's own database, from redirecting a fork's reader. */
export const NO_OVERRIDE = '';
/** Kilo Code moved from Cline-style task files to an OpenCode-style `kilo.db`; read both, as one agent. */
export function kiloParser(tasks: Parser = clineParser('Kilo Code', clineRoots(KILO_EXTENSION)), database: Parser = opencodeParser(kiloRoots(), NO_OVERRIDE, { name: 'Kilo Code', database: 'kilo' })): Parser {
  const diag = diagnostics(), parts = [tasks, database];
  return {
    name: 'Kilo Code', diagnostics: diag,
    async detect() { return (await Promise.all(parts.map(part => part.detect()))).some(Boolean); },
    async *parse(options) {
      for (const part of parts) { yield* part.parse(options); diag.skippedLines += part.diagnostics?.skippedLines ?? 0; diag.unreadableFiles += part.diagnostics?.unreadableFiles ?? 0; }
    },
  };
}
export const kiloRoots = (home = os.homedir(), env: NodeJS.ProcessEnv = process.env): string[] =>
  env.KILO_DATA_DIR ? [env.KILO_DATA_DIR] : [path.join(env.XDG_DATA_HOME || path.join(home, '.local', 'share'), 'kilo')];
export const clineParsers = (): Parser[] => [clineParser('Cline', clineRoots(CLINE_EXTENSION), clineSessionRoots()), clineParser('Roo Code', clineRoots(ROO_EXTENSION)), kiloParser()];
