import path from 'node:path';
import os from 'node:os';
import { categorize } from '../categories.js';
import { addTally, promptTally, replyTally } from '../phrases.js';
import type { Parser } from '../types.js';
import { addEvent, addUsage, date, diagnostics, exists, finishSession, jsonLines, newSession, num, setProject, walk } from './shared.js';

interface Usage { input: number; output: number; cacheRead: number }

/** GitHub Copilot CLI: one `session-state/<id>/events.jsonl` journal per session. */
export function copilotParser(root = process.env.COPILOT_HOME || path.join(os.homedir(), '.copilot')): Parser {
  const diag = diagnostics(), sessions = path.join(root, 'session-state');
  return {
    name: 'Copilot CLI', diagnostics: diag, detect: () => exists(sessions),
    async *parse({ year }) {
      for await (const file of walk(sessions, name => name === 'events.jsonl', 1)) {
        const s = newSession('Copilot CLI', path.basename(path.dirname(file)), new Date(NaN));
        // A resumed session restores its earlier totals, so shutdown metrics are cumulative: keep each model's largest snapshot.
        const usage = new Map<string, Usage>();
        for await (const row of jsonLines(file, diag)) {
          const ts = date(row.timestamp), data = row.data;
          if (!ts || typeof row.type !== 'string' || !data || typeof data !== 'object') continue;
          if (!Number.isFinite(+s.start)) s.start = s.end = ts;
          if (row.type === 'session.start' || row.type === 'session.resume') setProject(s, data.context?.cwd);
          if (ts.getFullYear() !== year) continue;
          const model = row.type === 'session.model_change' ? data.newModel : data.selectedModel;
          if (typeof model === 'string' && model) s.models[model] ??= 0;
          if (row.type === 'session.shutdown' && data.modelMetrics && typeof data.modelMetrics === 'object') {
            for (const [name, metrics] of Object.entries<any>(data.modelMetrics)) {
              const u = metrics?.usage;
              if (!u || typeof u !== 'object') continue;
              // Copilot's inputTokens include cache reads; report those separately like every other reader.
              const cacheRead = num(u.cacheReadTokens), next = { input: Math.max(0, num(u.inputTokens) - cacheRead), output: num(u.outputTokens), cacheRead };
              const previous = usage.get(name);
              if (!previous || next.input + next.output >= previous.input + previous.output) usage.set(name, next);
            }
          }
          // Sub-agent rows carry agentId; they are not the person's own turns.
          if (row.agentId || !/^(?:user|assistant|tool)\./.test(row.type)) continue;
          addEvent(s, ts, row.type === 'user.message');
          if (row.type === 'user.message') { s.promptCount++; if (typeof data.content === 'string') { s.topicHint ??= categorize(data.content); s.manners = addTally(s.manners, promptTally(data.content)); } }
          if (row.type === 'assistant.message' && typeof data.content === 'string') s.agreement = addTally(s.agreement, replyTally(data.content));
        }
        if (!s.events!.length) continue;
        for (const [name, u] of usage) {
          s.inputTokens += u.input; s.outputTokens += u.output; s.cacheReadTokens = (s.cacheReadTokens ?? 0) + u.cacheRead;
          s.models[name] = u.input + u.output; s.tokensKnown = true;
          addUsage(s, name, u.input, u.output, u.cacheRead);
        }
        finishSession(s);
        yield s;
      }
    },
  };
}
