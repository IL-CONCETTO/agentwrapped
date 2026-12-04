import path from 'node:path';
import os from 'node:os';
import { readFile } from 'node:fs/promises';
import { categorize } from '../categories.js';
import type { Parser } from '../types.js';
import { addEvent, diagnostics, editorDataRoots, exists, finishSession, milliseconds, newSession, num, walk } from './shared.js';

const EDITORS = ['Code', 'Code - Insiders', 'VSCodium', 'Cursor', 'Windsurf'];
/** Cline and its forks share one task layout: `<globalStorage>/<extension>/tasks/<task>/ui_messages.json`. */
export const CLINE_FAMILY = [
  { name: 'Cline', extension: 'saoudrizwan.claude-dev' },
  { name: 'Roo Code', extension: 'rooveterinaryinc.roo-cline' },
  { name: 'Kilo Code', extension: 'kilocode.kilo-code' },
] as const;

export function clineRoots(extension: string, home = os.homedir(), env: NodeJS.ProcessEnv = process.env, platform: NodeJS.Platform = process.platform): string[] {
  const roots = editorDataRoots(home, env, platform).flatMap(base => EDITORS.map(editor => path.join(base, editor, 'User', 'globalStorage', extension, 'tasks')));
  // Standalone Cline keeps the same task files outside any editor.
  if (extension === CLINE_FAMILY[0].extension) roots.push(path.join(env.CLINE_DIR || path.join(home, '.cline'), 'data', 'tasks'));
  return roots;
}

export function clineParser(name: string, roots: string[]): Parser {
  const diag = diagnostics();
  return {
    name, diagnostics: diag,
    async detect() { return (await Promise.all(roots.map(exists))).some(Boolean); },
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
        for (const m of messages) {
          const ts = typeof m?.ts === 'number' ? milliseconds(m.ts) : undefined;
          if (!ts || !['say', 'ask'].includes(m.type)) { diag.skippedLines++; continue; }
          if (!Number.isFinite(+s.start)) s.start = s.end = ts;
          if (ts.getFullYear() !== year) continue;
          addEvent(s, ts);
          if (m.type !== 'say') continue;
          if (m.say === 'task' || m.say === 'user_feedback') { s.promptCount++; if (typeof m.text === 'string') s.topicHint ??= categorize(m.text); }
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
        }
        if (s.events!.length) { finishSession(s); yield s; }
      }
    },
  };
}
export const clineParsers = (): Parser[] => CLINE_FAMILY.map(agent => clineParser(agent.name, clineRoots(agent.extension)));
