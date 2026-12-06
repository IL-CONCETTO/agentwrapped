import { createReadStream } from 'node:fs';
import { access, opendir, readFile } from 'node:fs/promises';
import { createInterface } from 'node:readline';
import path from 'node:path';
import { createHash } from 'node:crypto';
import type { Diagnostics, Session } from '../types.js';

export const diagnostics = (): Diagnostics => ({ skippedLines: 0, unreadableFiles: 0 });
export async function jsonObject(file: string, diag: Diagnostics): Promise<any | undefined> {
  let source: string;
  try { source = await readFile(file, 'utf8'); } catch { diag.unreadableFiles++; return; }
  try {
    const value = JSON.parse(source);
    if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error();
    return value;
  } catch { diag.skippedLines++; }
}
export const projectBasename = (value: unknown): string | undefined => typeof value === 'string' && value.trim() ? path.win32.basename(value.trim().replace(/\//g, '\\')) : undefined;
export function setProject(s: Pick<Session, 'project' | 'projectKey'>, directory: unknown): void {
  const name = projectBasename(directory);
  if (!name || typeof directory !== 'string') return;
  const windows = /^(?:[a-z]:[\\/]|\\\\|\/\/)/i.test(directory);
  const normalized = (windows ? path.win32 : path.posix).normalize(directory.trim()).replace(/[\\/]+$/, '');
  s.project = name;
  s.projectKey = createHash('sha256').update(windows ? normalized.toLowerCase() : normalized).digest('hex');
}
export function milliseconds(value: unknown): Date | undefined {
  const timestamp = typeof value === 'number' && Number.isFinite(value) ? new Date(value) : date(value);
  return timestamp && Number.isFinite(+timestamp) ? timestamp : undefined;
}
export function finishSession(s: Session): void {
  s.events!.sort((a, b) => +a.timestamp - +b.timestamp);
  if (s.events!.length) { s.start = s.events![0]!.timestamp; s.end = s.events!.at(-1)!.timestamp; }
}
export async function exists(p: string): Promise<boolean> {
  try { await access(p); return true; } catch { return false; }
}
const SKIP = new Set(['.git', 'node_modules', '.cache', '.venv', 'venv', 'dist', 'vendor']);
export async function* walk(root: string, match: (name: string) => boolean, depth = Infinity): AsyncGenerator<string> {
  try {
    const dir = await opendir(root);
    for await (const entry of dir) {
      const file = path.join(root, entry.name);
      if (entry.isFile() && match(entry.name)) yield file;
      else if (entry.isDirectory() && depth > 0 && !SKIP.has(entry.name)) yield* walk(file, match, depth - 1);
    }
  } catch { /* Missing and inaccessible roots are normal. Never follow symlinks. */ }
}
export async function* lines(file: string, diag: Diagnostics): AsyncGenerator<string> {
  try {
    const stream = createReadStream(file, { encoding: 'utf8' });
    const reader = createInterface({ input: stream, crlfDelay: Infinity });
    // Forward stream errors into the async iterator rather than an unhandled event.
    stream.on('error', () => { diag.unreadableFiles++; reader.close(); });
    try { for await (const line of reader) yield line; }
    finally { reader.close(); stream.destroy(); }
  } catch { diag.unreadableFiles++; }
}
export async function* jsonLines(file: string, diag: Diagnostics): AsyncGenerator<any> {
  for await (const line of lines(file, diag)) {
    if (!line.trim()) continue;
    try {
      const data: unknown = JSON.parse(line);
      if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error();
      yield data;
    } catch { diag.skippedLines++; }
  }
}
export const num = (n: unknown): number => typeof n === 'number' && Number.isFinite(n) && n >= 0 ? n : 0;
export function date(value: unknown): Date | undefined {
  if (typeof value !== 'string') return;
  const d = new Date(value);
  return Number.isFinite(d.getTime()) ? d : undefined;
}
export function textContent(value: unknown): string {
  if (typeof value === 'string') return value;
  if (Array.isArray(value)) return value.filter(v => v?.type === 'text' || v?.type === 'input_text').map(v => typeof v.text === 'string' ? v.text : '').join(' ');
  return '';
}
export function newSession(agent: string, id: string, start: Date): Session {
  return { agent, id, start, end: start, activeMs: 0, inputTokens: 0, outputTokens: 0, models: {}, promptCount: 0, events: [], tokensKnown: false, timeKnown: false };
}
export function addUsage(s: Session, model: unknown, input: number, output: number, cacheRead = 0, cacheWrite = 0): void {
  if (typeof model !== 'string' || !model) return;
  const u = (s.usage ??= {})[model] ??= { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 };
  u.input += input; u.output += output; u.cacheRead += cacheRead; u.cacheWrite += cacheWrite;
}
export function addEvent(s: Session, d: Date, prompt = false): void {
  if (d < s.start) s.start = d;
  if (d > s.end) s.end = d;
  s.events!.push(prompt ? { timestamp: d, prompt } : { timestamp: d });
  s.timeKnown = s.events!.length > 1;
}
/** Where VS Code-family editors keep per-user data on this platform. */
export function editorDataRoots(home: string, env: NodeJS.ProcessEnv, platform: NodeJS.Platform): string[] {
  if (platform === 'darwin') return [path.join(home, 'Library', 'Application Support')];
  if (platform === 'win32') return [env.APPDATA || path.join(home, 'AppData', 'Roaming')];
  return [env.XDG_CONFIG_HOME || path.join(home, '.config')];
}
