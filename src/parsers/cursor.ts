import path from 'node:path';
import os from 'node:os';
import { categorize } from '../categories.js';
import { addTally, promptTally, replyTally } from '../phrases.js';
import type { Parser } from '../types.js';
import { addEvent, addUsage, date, diagnostics, editorDataRoots, exists, finishSession, milliseconds, newSession, num } from './shared.js';

export const cursorDatabases = (home = os.homedir(), env: NodeJS.ProcessEnv = process.env, platform: NodeJS.Platform = process.platform): string[] =>
  editorDataRoots(home, env, platform).map(base => path.join(base, 'Cursor', 'User', 'globalStorage', 'state.vscdb'));
const epoch = (value: unknown): Date | undefined => typeof value === 'number' && value > 1e12 ? milliseconds(value) : date(value);

/** Cursor chats: `composerData:<id>` rows and their `bubbleId:<id>:<bubble>` messages in the editor's state database. */
export function cursorParser(files: string[] = cursorDatabases()): Parser {
  const diag = diagnostics();
  return {
    name: 'Cursor', diagnostics: diag,
    async detect() { return (await Promise.all(files.map(exists))).some(Boolean); },
    async *parse({ year }) {
      const seen = new Set<string>();
      for (const file of files) {
        if (!await exists(file)) continue;
        let db: import('better-sqlite3').Database | undefined;
        try {
          const { default: Database } = await import('better-sqlite3');
          db = new Database(file, { readonly: true, fileMustExist: true, timeout: 1000 });
          db.exec('BEGIN'); // One consistent read snapshot while Cursor may be running.
          if (!db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='cursorDiskKV'").get()) continue;
          const parse = (value: unknown): any | undefined => {
            try { const row = JSON.parse(String(value)); if (row && typeof row === 'object' && !Array.isArray(row)) return row; } catch { /* Do not echo private JSON. */ }
            diag.skippedLines++;
          };
          const readBubbles = db.prepare("SELECT value FROM cursorDiskKV WHERE key >= ? AND key < ? ORDER BY rowid");
          for (const stored of db.prepare("SELECT key, value FROM cursorDiskKV WHERE key >= 'composerData:' AND key < 'composerData;' ORDER BY rowid").iterate() as Iterable<{ key: string; value: unknown }>) {
            const id = stored.key.slice('composerData:'.length);
            if (stored.value === null || seen.has(id)) continue;
            const meta = parse(stored.value), start = epoch(meta?.createdAt);
            if (!meta || !start) continue;
            seen.add(id);
            // Older builds keep messages inline; newer ones store one row per bubble.
            const bubbles: any[] = Array.isArray(meta.conversation) && meta.conversation.length ? meta.conversation
              : (readBubbles.all(`bubbleId:${id}:`, `bubbleId:${id};`) as { value: unknown }[]).filter(b => b.value !== null).map(b => parse(b.value)).filter(Boolean);
            const s = newSession('Cursor', id, start);
            let undatedPrompt = false;
            for (const b of bubbles) {
              const user = b.type === 1, ts = epoch(b.createdAt) ?? epoch(b.timingInfo?.clientStartTime);
              // Undated bubbles belong to the year their chat started; they add no time.
              if ((ts ?? start).getFullYear() !== year) continue;
              const prompt = user && typeof b.text === 'string' && !!b.text.trim();
              if (ts) addEvent(s, ts, prompt);
              else if (prompt) undatedPrompt = true;
              const end = epoch(b.timingInfo?.clientEndTime);
              if (end?.getFullYear() === year) addEvent(s, end);
              if (prompt) { s.promptCount++; s.topicHint ??= categorize(b.text); s.manners = addTally(s.manners, promptTally(b.text)); }
              if (b.type === 2 && typeof b.text === 'string') s.agreement = addTally(s.agreement, replyTally(b.text));
              const model = user ? undefined : b.modelInfo?.modelName;
              const named = typeof model === 'string' && model && model !== 'default';
              if (named) s.models[model] ??= 0;
              // Cursor often writes zero counters; only a positive count is recorded usage.
              const input = num(b.tokenCount?.inputTokens), output = num(b.tokenCount?.outputTokens);
              if (input + output > 0) {
                s.inputTokens += input; s.outputTokens += output; s.tokensKnown = true;
                if (named) { s.models[model] = (s.models[model] ?? 0) + input + output; addUsage(s, model, input, output); }
              }
            }
            // A prompt missing from the timeline would merge the runs on either side of it.
            if (undatedPrompt) for (const event of s.events!) delete event.prompt;
            if (s.promptCount) { finishSession(s); yield s; }
          }
        } catch { diag.unreadableFiles++; }
        finally { db?.close(); }
      }
    },
  };
}
