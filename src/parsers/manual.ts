import { readFile } from 'node:fs/promises';
import type { Session } from '../types.js';
import { categorize } from '../categories.js';

export type Ask = (question: string) => Promise<string>;
const safeName = (s: unknown): s is string => typeof s === 'string' && s.length > 0 && s.length <= 60 && !/[\x00-\x1f<>\\/]/.test(s);
const importDate = (value: string): Date => new Date(/^\d{4}-\d\d-\d\d$/.test(value) ? `${value}T00:00:00` : value);
function number(value: unknown, name: string, fallback?: number): number {
  if (value === undefined && fallback !== undefined) return fallback;
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > 1e15) throw new Error(`Invalid ${name} in import`);
  return value;
}
/** The file path and row contents never appear in errors or output. */
export async function importSessions(file: string): Promise<Session[]> {
  let rows: unknown;
  try { rows = JSON.parse(await readFile(file, 'utf8')); } catch { throw new Error('Could not read import: expected a JSON array of sessions'); }
  if (!Array.isArray(rows) || rows.length > 100000) throw new Error('Import must be an array of at most 100000 sessions');
  return rows.map((r: any, i) => {
    if (!r || !safeName(r.agent)) throw new Error('Invalid agent name in import (max 60 characters, no paths)');
    const start = importDate(r.start), end = importDate(r.end ?? r.start);
    if (!Number.isFinite(+start) || !Number.isFinite(+end) || end < start) throw new Error('Invalid date in import');
    const models: Record<string, number> = {};
    for (const [k, v] of Object.entries(r.models ?? {})) { if (!safeName(k)) throw new Error('Invalid model in import'); models[k] = number(v, 'model tokens'); }
    const s: Session = {
      agent: r.agent, id: `import-${i}`, start, end, activeMs: number(r.activeMs, 'activeMs', 0),
      inputTokens: number(r.inputTokens, 'inputTokens', 0), outputTokens: number(r.outputTokens, 'outputTokens', 0),
      promptCount: number(r.promptCount, 'promptCount', 0), models,
      tokensKnown: r.tokensKnown !== false && (r.inputTokens !== undefined || r.outputTokens !== undefined),
      timeKnown: r.timeKnown !== false && r.activeMs !== undefined, promptsKnown: r.promptCount !== undefined,
      selfReported: r.selfReported === true,
    };
    if (r.project !== undefined) { if (!safeName(r.project)) throw new Error('Invalid project name in import'); s.project = r.project; }
    if (typeof r.topicHint === 'string') s.topicHint = categorize(r.topicHint);
    for (const key of ['toolCalls', 'agentRuns', 'compactions'] as const) if (r[key] !== undefined) s[key] = Math.floor(number(r[key], key));
    if (r.cacheReadTokens !== undefined) s.cacheReadTokens = number(r.cacheReadTokens, 'cacheReadTokens');
    // The import format has no per-model split, so only a session whose one model accounts for every token is attributed.
    const [only, ...others] = Object.keys(models);
    if (only && !others.length && s.tokensKnown && !s.selfReported && models[only] === s.inputTokens + s.outputTokens) s.usage = { [only]: { input: s.inputTokens, output: s.outputTokens, cacheRead: s.cacheReadTokens ?? 0, cacheWrite: 0 } };
    if (r.reportedSessions !== undefined) s.reportedSessions = Math.floor(number(r.reportedSessions, 'reportedSessions'));
    if (r.reportedActiveDays !== undefined) s.reportedActiveDays = Math.floor(number(r.reportedActiveDays, 'reportedActiveDays'));
    if (r.reportedTokens !== undefined) s.reportedTokens = number(r.reportedTokens, 'reportedTokens');
    const whole = (v: unknown, name: string) => Math.floor(number(v, name));
    if (r.manners !== undefined) s.manners = { prompts: whole(r.manners?.prompts, 'manners'), swears: whole(r.manners.swears, 'manners'), please: whole(r.manners.please, 'manners'), thanks: whole(r.manners.thanks, 'manners') };
    if (r.agreement !== undefined) s.agreement = { replies: whole(r.agreement?.replies, 'agreement'), count: whole(r.agreement.count, 'agreement') };
    if (r.events !== undefined) {
      if (!Array.isArray(r.events)) throw new Error('Invalid events in import');
      s.events = r.events.map((e: any) => { const timestamp = importDate(typeof e === 'string' ? e : e?.timestamp); if (!Number.isFinite(+timestamp)) throw new Error('Invalid event date in import'); return e?.prompt === true ? { timestamp, prompt: true } : { timestamp }; });
      s.timeKnown = s.events!.length > 1;
    }
    return s;
  });
}
async function askNumber(ask: Ask, question: string, max = 1e12): Promise<number | undefined> {
  for (;;) {
    const raw = (await ask(question)).trim();
    if (!raw) return undefined;
    const n = Number(raw);
    if (Number.isFinite(n) && n >= 0 && n <= max) return n;
    // Keep validation local; do not echo what the user typed.
  }
}
export async function manualSession(ask: Ask, year: number, cursor = false): Promise<Session> {
  let name = cursor ? 'Cursor' : '';
  while (!safeName(name)) name = (await ask('Agent name (no paths, max 60 characters): ')).trim();
  let count: number | undefined;
  while (!count || !Number.isInteger(count)) count = await askNumber(ask, cursor ? 'Sessions or requests (positive integer): ' : 'Sessions (positive integer): ');
  const hours = cursor ? undefined : await askNumber(ask, 'Rough hours (blank if unknown): ', 8784);
  const tokens = await askNumber(ask, 'Total tokens (blank if unknown): ');
  const daysInYear = Math.round((Date.UTC(year + 1, 0, 1) - Date.UTC(year, 0, 1)) / 86400000);
  const days = cursor ? await askNumber(ask, 'Active days (blank if unknown): ', daysInYear) : undefined;
  const start = new Date(year, 0, 1);
  return { agent: `${name} (manual)`, id: 'manual', start, end: start, activeMs: (hours ?? 0) * 3600000, inputTokens: 0, outputTokens: 0, reportedTokens: tokens, models: {}, promptCount: 0, promptsKnown: false, reportedSessions: count, reportedActiveDays: days === undefined ? undefined : Math.floor(days), selfReported: true, tokensKnown: false, timeKnown: hours !== undefined };
}
