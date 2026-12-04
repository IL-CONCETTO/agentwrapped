import { claudeParser } from './claude.js';
import { codexParser } from './codex.js';
import { geminiParser } from './gemini.js';
import { opencodeParser } from './opencode.js';
import { aiderParser, aiderRoots } from './aider.js';
import { copilotParser } from './copilot.js';
import { clineParsers } from './cline.js';
import { cursorParser } from './cursor.js';
import type { Parser, Session } from '../types.js';

export const registry = (extraAiderRoots: string[] = []): Parser[] => [claudeParser(), codexParser(), geminiParser(), opencodeParser(), aiderParser(aiderRoots(extraAiderRoots)), copilotParser(), ...clineParsers(), cursorParser()];
export async function collect(parsers: Parser[], year: number): Promise<{ sessions: Session[]; found: { name: string; count: number }[]; skippedLines: number; unreadableFiles: number; excludedBackgroundSessions: number }> {
  const sessions: Session[] = [], found: { name: string; count: number }[] = [];
  let skippedLines = 0, unreadableFiles = 0, excludedBackgroundSessions = 0;
  const detected = await Promise.all(parsers.map(async p => { try { return await p.detect(); } catch { return false; } }));
  for (const [i, p] of parsers.entries()) {
    if (!detected[i]) continue;
    let count = 0;
    try { for await (const session of p.parse({ year })) { sessions.push(session); count++; } }
    catch { unreadableFiles++; }
    found.push({ name: p.name, count });
    skippedLines += p.diagnostics?.skippedLines ?? 0;
    unreadableFiles += p.diagnostics?.unreadableFiles ?? 0;
    excludedBackgroundSessions += p.diagnostics?.excludedBackgroundSessions ?? 0;
  }
  return { sessions, found, skippedLines, unreadableFiles, excludedBackgroundSessions };
}
