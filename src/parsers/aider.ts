import path from 'node:path';
import os from 'node:os';
import { lstat } from 'node:fs/promises';
import type { Parser, Session } from '../types.js';
import { categorize } from '../categories.js';
import { addTally, promptTally } from '../phrases.js';
import { addUsage, date, diagnostics, exists, lines, newSession, setProject, walk } from './shared.js';

export function aiderRoots(extra: string[] = []): string[] {
  const roots = [...extra, ...['code', 'projects', 'dev', 'src', 'Documents'].map(n => path.join(os.homedir(), n))];
  return [...new Set(roots.map(r => path.resolve(r)))];
}
export function parseTokenNumber(s: string): number {
  return Math.round(Number.parseFloat(s.replaceAll(',', '')) * (/k$/i.test(s) ? 1000 : 1));
}
export function aiderParser(roots = aiderRoots(), cwd = process.cwd()): Parser {
  const diag = diagnostics();
  async function files(): Promise<string[]> {
    const found = new Set<string>();
    for (let dir = path.resolve(cwd); ; dir = path.dirname(dir)) {
      const file = path.join(dir, '.aider.chat.history.md');
      try { if ((await lstat(file)).isFile()) found.add(file); } catch { /* Missing histories are normal. */ }
      if (dir === path.dirname(dir)) break;
    }
    for (const root of roots) for await (const f of walk(root, n => n === '.aider.chat.history.md', 4)) found.add(f);
    return [...found];
  }
  let cached: string[] | undefined;
  return {
    name: 'Aider', diagnostics: diag,
    async detect() { cached = await files(); return cached.length > 0; },
    async *parse({ year }) {
      for (const file of cached ?? await files()) {
        let s: Session | undefined, model: string | undefined, ambiguousModels = false;
        for await (const line of lines(file, diag)) {
          const start = /^# aider chat started at (\d{4}-\d\d-\d\d \d\d:\d\d:\d\d)/.exec(line);
          if (start) {
            if (s) yield s;
            const ts = date(start[1]!.replace(' ', 'T'));
            s = ts?.getFullYear() === year ? newSession('Aider', `${file}:${start[1]}`, ts) : undefined;
            model = undefined;
            ambiguousModels = false;
            if (s) { setProject(s, path.dirname(file)); s.events = undefined; }
          } else if (s) {
            if (line.startsWith('#### ')) { s.promptCount++; s.topicHint ??= categorize(line.slice(5)); s.manners = addTally(s.manners, promptTally(line.slice(5))); if (model) s.models[model] ??= 0; }
            const m = /^> (?:Main model|Model): (\S+)(?: with (\S+) edit format(?:, .*)?)?\s*$/.exec(line);
            if (m) model = m[1]!.trim();
            if (m?.[2] === 'architect' || line.startsWith('> Editor model:')) {
              // Architect and editor calls share unlabeled token reports, including in verbose logs.
              // Keep earlier measured usage and prompted model observations; only later allocation is unknown.
              ambiguousModels = true;
            }
            const tokens = /^> Tokens: ([\d.,]+k?) sent, ([\d.,]+k?) received\./i.exec(line);
            if (tokens) {
              const input = parseTokenNumber(tokens[1]!), output = parseTokenNumber(tokens[2]!);
              s.inputTokens += input; s.outputTokens += output; s.tokensKnown = true;
              const tokenModel = ambiguousModels ? 'unknown' : model;
              if (tokenModel) s.models[tokenModel] = (s.models[tokenModel] ?? 0) + input + output;
              if (!ambiguousModels) addUsage(s, model, input, output);
            }
          }
        }
        if (s) yield s;
      }
    },
  };
}
