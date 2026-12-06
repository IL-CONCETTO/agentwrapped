import path from 'node:path';
import os from 'node:os';
import { categorize } from '../categories.js';
import type { Parser, Session } from '../types.js';
import { addEvent, addUsage, date, diagnostics, exists, jsonLines, newSession, num, setProject, textContent, walk } from './shared.js';

export function claudeParser(root = path.join(process.env.CLAUDE_CONFIG_DIR ?? path.join(os.homedir(), '.claude'), 'projects')): Parser {
  const diag = diagnostics();
  return {
    name: 'Claude Code', diagnostics: diag, detect: () => exists(root),
    async *parse({ year }) {
      const seen = new Set<string>();
      const excluded = new Set<string>();
      const sessions = new Map<string, Session>();
      // Record ids only: one assistant message spans several rows, and resumed files repeat rows.
      const activity = new Map<string, { tools: Set<string>; agents: Set<string>; compactions: Set<string> }>();
      const counted = (id: string) => activity.get(id) ?? activity.set(id, { tools: new Set(), agents: new Set(), compactions: new Set() }).get(id)!;
      for await (const file of walk(root, name => name.endsWith('.jsonl'))) {
        for await (const row of jsonLines(file, diag)) {
          if (row.isSidechain || row.isSynthetic || row.message?.isSynthetic) continue;
          const ts = date(row.timestamp);
          if (!ts || ts.getFullYear() !== year) continue;
          // Agent SDK SDKCompactBoundaryMessage: one system row per compaction.
          if (row.type === 'system' && row.subtype === 'compact_boundary' && typeof row.sessionId === 'string' && typeof row.uuid === 'string') counted(row.sessionId).compactions.add(row.uuid);
          if (!['user', 'assistant'].includes(row.type)) continue;
          const content = row.message?.content;
          if (content !== undefined && typeof content !== 'string' && !Array.isArray(content)) { diag.skippedLines++; continue; }
          const id = typeof row.sessionId === 'string' ? row.sessionId : file;
          if (excluded.has(id)) continue;
          const current = sessions.get(id);
          const user = row.type === 'user' && !row.isMeta && !(Array.isArray(content) && content.every((c: any) => c?.type === 'tool_result'));
          const firstText = user && !current?.promptCount ? textContent(content) : '';
          // Claude-Mem's documented worker cwd and bootstrap identify internal observer runs.
          // Never filter a human project merely named observer-sessions or a later quoted prompt.
          // Sources: claude-mem/src/shared/paths.ts, plugin/modes/code.json, issue #832.
          const observerCwd = !current?.project && typeof row.cwd === 'string' && /(?:^|[\\/])\.claude-mem[\\/]observer-sessions[\\/]?$/i.test(row.cwd);
          const observerPrompt = /^\s*You are a Claude-Mem, a specialized observer tool for creating searchable memory\b/i.test(firstText) && firstText.includes('<observed_from_primary_session>');
          if (observerCwd || observerPrompt) {
            excluded.add(id); sessions.delete(id); diag.excludedBackgroundSessions = excluded.size; continue;
          }
          // Messages API tool_use blocks; the sub-agent tool is Agent, named Task in older versions.
          if (row.type === 'assistant' && Array.isArray(content)) for (const block of content) if (block?.type === 'tool_use' && typeof block.id === 'string') {
            counted(id).tools.add(block.id);
            if (block.name === 'Agent' || block.name === 'Task') counted(id).agents.add(block.id);
          }
          const mid = row.message?.id ?? row.uuid;
          const key = mid ? `${id}:${mid}` : undefined;
          if (key && seen.has(key)) continue;
          if (key) seen.add(key);
          const s = current ?? newSession('Claude Code', id, ts);
          sessions.set(id, s);
          addEvent(s, ts, user);
          setProject(s, row.cwd);
          if (user) {
            s.promptCount++;
            if (!s.topicHint) s.topicHint = categorize(textContent(row.message?.content));
          }
          const model = row.type === 'assistant' ? row.message?.model : undefined;
          if (typeof model === 'string') s.models[model] ??= 0;
          const usage = row.message?.usage;
          if (usage && typeof usage === 'object') {
            s.tokensKnown = true;
            const input = num(usage.input_tokens) + num(usage.cache_creation_input_tokens);
            const output = num(usage.output_tokens);
            s.inputTokens += input; s.outputTokens += output;
            s.cacheReadTokens = (s.cacheReadTokens ?? 0) + num(usage.cache_read_input_tokens);
            if (typeof row.message.model === 'string') s.models[row.message.model] = (s.models[row.message.model] ?? 0) + input + output;
            addUsage(s, row.message.model, num(usage.input_tokens), output, num(usage.cache_read_input_tokens), num(usage.cache_creation_input_tokens));
          }
        }
      }
      for (const s of sessions.values()) {
        const found = activity.get(s.id);
        s.toolCalls = found?.tools.size ?? 0; s.agentRuns = found?.agents.size ?? 0; s.compactions = found?.compactions.size ?? 0;
        yield s;
      }
    },
  };
}
