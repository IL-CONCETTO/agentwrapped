import path from 'node:path';
import os from 'node:os';
import { readFile } from 'node:fs/promises';
import { categorize } from '../categories.js';
import { addTally, promptTally, replyTally } from '../phrases.js';
import type { Agreement, Manners, Parser, Session } from '../types.js';
import { addEvent, addUsage, date, diagnostics, exists, finishSession, jsonLines, jsonObject, newSession, num, setProject, walk } from './shared.js';

interface Message {
  id: string; type: string; timestamp?: Date; topic?: string; manners?: Manners; agreement?: Agreement;
  input: number; output: number; cache: number; known: boolean; model?: string; tools: number;
}
const promptText = (value: unknown): string => typeof value === 'string' ? value : Array.isArray(value) ? value.map(p => typeof p?.text === 'string' ? p.text : '').join(' ') : '';

/** Upstream ChatRecordingService: legacy JSON and append-only JSONL, including rewinds/checkpoints. */
export function geminiParser(root = path.join(process.env.GEMINI_CLI_HOME ?? os.homedir(), '.gemini')): Parser {
  const diag = diagnostics();
  return {
    name: 'Gemini CLI', diagnostics: diag, detect: () => exists(path.join(root, 'tmp')),
    async *parse({ year }) {
      const files: string[] = [];
      for await (const file of walk(path.join(root, 'tmp'), n => /^session-.*\.jsonl?$/.test(n), 2)) if (path.basename(path.dirname(file)) === 'chats') files.push(file);
      // A migrated JSONL recording supersedes its original JSON copy.
      files.sort((a, b) => Number(b.endsWith('.jsonl')) - Number(a.endsWith('.jsonl')) || a.localeCompare(b));
      const seen = new Set<string>();
      for (const file of files) {
        let id: string | undefined, start: Date | undefined, kind = 'main';
        const project: Pick<Session, 'project' | 'projectKey'> = {};
        const messages = new Map<string, Message>();
        const upsert = (row: any) => {
          if (!row || typeof row.id !== 'string' || !['user', 'gemini'].includes(row.type)) return;
          const t = row.tokens;
          messages.set(row.id, {
            id: row.id, type: row.type, timestamp: date(row.timestamp),
            topic: row.type === 'user' ? categorize(promptText(row.content)) : undefined,
            manners: row.type === 'user' ? promptTally(promptText(row.content)) : undefined, agreement: row.type === 'gemini' ? replyTally(promptText(row.content)) : undefined,
            input: Math.max(0, num(t?.input) - num(t?.cached)), output: num(t?.output) + num(t?.thoughts), cache: num(t?.cached),
            known: !!t && (typeof t.input === 'number' || typeof t.output === 'number'), model: typeof row.model === 'string' ? row.model : undefined,
            tools: Array.isArray(row.toolCalls) ? row.toolCalls.length : 0,
          });
        };
        const metadata = (row: any) => {
          if (typeof row?.sessionId === 'string') id = row.sessionId;
          start = date(row?.startTime) ?? start;
          if (typeof row?.kind === 'string') kind = row.kind;
          if (!project.project && Array.isArray(row?.directories)) setProject(project, row.directories[0]);
        };
        const patch = (row: any) => {
          if (!row || typeof row.id !== 'string') return;
          const old = messages.get(row.id);
          if (old?.type === 'user' && row.content !== undefined) { old.topic = categorize(promptText(row.content)); old.manners = promptTally(promptText(row.content)); }
          else if (old && row.content !== undefined) old.agreement = replyTally(promptText(row.content));
        };
        const processRow = (row: any) => {
          metadata(row);
          if (Array.isArray(row.messages)) for (const message of row.messages) upsert(message);
          if (row.$set && typeof row.$set === 'object') {
            metadata(row.$set);
            if (Array.isArray(row.$set.messages)) { messages.clear(); for (const message of row.$set.messages) upsert(message); }
          } else if (typeof row.$rewindTo === 'string') {
            let remove = !messages.has(row.$rewindTo);
            for (const key of messages.keys()) { remove ||= key === row.$rewindTo; if (remove) messages.delete(key); }
          } else if (row.$patch && typeof row.$patch === 'object') {
            const p = row.$patch;
            patch(p);
            if (Array.isArray(p.updates)) for (const update of p.updates) patch(update);
            if (Array.isArray(p.removeIds)) for (const key of p.removeIds) messages.delete(key);
            if (Array.isArray(p.orderIds)) {
              const ordered = p.orderIds.filter((key: unknown) => typeof key === 'string' && messages.has(key));
              const moved = ordered.map((key: string) => messages.get(key)!);
              for (const key of ordered) messages.delete(key);
              for (const message of moved) messages.set(message.id, message);
            }
          } else upsert(row);
        };
        if (file.endsWith('.jsonl')) { for await (const row of jsonLines(file, diag)) processRow(row); }
        else { const row = await jsonObject(file, diag); if (row) processRow(row); }
        if (!id || !start || kind === 'subagent' || seen.has(id)) continue;
        seen.add(id);
        if (!project.project) {
          try { setProject(project, await readFile(path.join(path.dirname(path.dirname(file)), '.project_root'), 'utf8')); } catch { /* Legacy project hashes are not names. */ }
        }
        // ConversationRecord's toolCalls; compactions and sub-agent launches are not confirmed in recordings.
        const s = Object.assign(newSession('Gemini CLI', id, start), project, { toolCalls: 0 });
        for (const row of messages.values()) {
          if (!row.timestamp || row.timestamp.getFullYear() !== year) continue;
          addEvent(s, row.timestamp, row.type === 'user');
          if (row.type === 'user') { s.promptCount++; s.topicHint ??= row.topic; s.manners = addTally(s.manners, row.manners); }
          else {
            s.agreement = addTally(s.agreement, row.agreement);
            s.toolCalls! += row.tools;
            if (row.model) s.models[row.model] = (s.models[row.model] ?? 0) + (row.known ? row.input + row.output : 0);
            if (row.known) {
              s.tokensKnown = true; s.inputTokens += row.input; s.outputTokens += row.output;
              s.cacheReadTokens = (s.cacheReadTokens ?? 0) + row.cache;
              addUsage(s, row.model, row.input, row.output, row.cache);
            }
          }
        }
        if (s.events!.length) { finishSession(s); yield s; }
      }
    },
  };
}
