import path from 'node:path';
import os from 'node:os';
import { categorize } from '../categories.js';
import type { Parser, Session } from '../types.js';
import { addEvent, date, diagnostics, exists, jsonLines, newSession, num, textContent, walk } from './shared.js';

export function claudeParser(root = path.join(process.env.CLAUDE_CONFIG_DIR ?? path.join(os.homedir(), '.claude'), 'projects')): Parser {
  const diag = diagnostics();
  return {
    name: 'Claude Code', diagnostics: diag, detect: () => exists(root),
    async *parse({ year }) {
      const seen = new Set<string>();
      const sessions = new Map<string, Session>();
      for await (const file of walk(root, name => name.endsWith('.jsonl'))) {
        for await (const row of jsonLines(file, diag)) {
          if (row.isSidechain || row.isSynthetic || row.message?.isSynthetic) continue;
          const ts = date(row.timestamp);
          if (!ts || ts.getFullYear() !== year || !['user', 'assistant'].includes(row.type)) continue;
          const content = row.message?.content;
          if (content !== undefined && typeof content !== 'string' && !Array.isArray(content)) { diag.skippedLines++; continue; }
          const id = typeof row.sessionId === 'string' ? row.sessionId : file;
          const mid = row.message?.id ?? row.uuid;
          const key = mid ? `${id}:${mid}` : undefined;
          if (key && seen.has(key)) continue;
          if (key) seen.add(key);
          const s = sessions.get(id) ?? newSession('Claude Code', id, ts);
          sessions.set(id, s);
          addEvent(s, ts);
          if (typeof row.cwd === 'string') s.project = path.basename(row.cwd);
          if (row.type === 'user' && !row.isMeta && !(Array.isArray(content) && content.every((c: any) => c?.type === 'tool_result'))) {
            s.promptCount++;
            if (!s.topicHint) s.topicHint = categorize(textContent(row.message?.content));
          }
          const usage = row.message?.usage;
          if (usage && typeof usage === 'object') {
            s.tokensKnown = true;
            const input = num(usage.input_tokens) + num(usage.cache_creation_input_tokens);
            const output = num(usage.output_tokens);
            s.inputTokens += input; s.outputTokens += output;
            s.cacheReadTokens = (s.cacheReadTokens ?? 0) + num(usage.cache_read_input_tokens);
            if (typeof row.message.model === 'string') s.models[row.message.model] = (s.models[row.message.model] ?? 0) + input + output;
          }
        }
      }
      yield* sessions.values();
    },
  };
}
