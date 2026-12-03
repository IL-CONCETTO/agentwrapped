import type { Stats } from './types.js';

export const MAX_BODY_BYTES = 600 * 1024;
export interface PublishPayload { stats: Stats; cardPng: string }
const object = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x);
const numeric = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x) && x >= 0 && x <= 1e15;
const short = (x: unknown, max = 80): x is string => typeof x === 'string' && x.length > 0 && x.length <= max && !/[\x00-\x1f<>\\]/.test(x);
const exact = (x: Record<string, unknown>, keys: string[]) => Object.keys(x).every(k => keys.includes(k));
const categories = ['refactor', 'bug fix', 'tests', 'new feature', 'docs', 'config/devops', 'UI/css', 'data/sql', 'other'];
function splits(x: unknown, models: boolean): boolean {
  return Array.isArray(x) && x.length <= (models ? 3 : 24) && x.every(s => object(s) && exact(s, ['name', 'count', 'percent']) && short(s.name, 80) && !/[\/]/.test(s.name) && (!models || ['Claude', 'GPT', 'Gemini', 'Other'].includes(s.name)) && numeric(s.count) && numeric(s.percent) && s.percent <= 100);
}
export function validStats(x: unknown): x is Stats {
  if (!object(x) || !exact(x, ['year', 'totalSessions', 'totalPrompts', 'inputTokens', 'outputTokens', 'totalTokens', 'cacheReadTokens', 'estimatedHours', 'activeDays', 'longestStreak', 'busiestDay', 'topMonth', 'topProjects', 'modelSplit', 'agentSplit', 'dayOfWeek', 'hourOfDay', 'persona', 'category', 'categories', 'funLines', 'selfReported', 'partialTokens', 'partialHours'])) return false;
  if (!Number.isInteger(x.year) || (x.year as number) < 2000 || (x.year as number) > 9998 || !numeric(x.totalSessions)) return false;
  for (const key of ['totalPrompts', 'inputTokens', 'outputTokens', 'totalTokens', 'cacheReadTokens', 'estimatedHours', 'activeDays', 'longestStreak']) if (x[key] !== undefined && !numeric(x[key])) return false;
  for (const key of ['selfReported', 'partialTokens', 'partialHours']) if (typeof x[key] !== 'boolean') return false;
  if (!splits(x.modelSplit, true) || !splits(x.agentSplit, false)) return false;
  if (x.busiestDay !== undefined && (typeof x.busiestDay !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(x.busiestDay))) return false;
  if (x.topMonth !== undefined && !['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'].includes(x.topMonth as string)) return false;
  if (x.persona !== undefined && !['Weekend warrior', 'Night owl', 'Early bird', '9 to 5er', 'After-hours maker'].includes(x.persona as string)) return false;
  if (x.category !== undefined && !categories.includes(x.category as string)) return false;
  if (!object(x.categories) || !exact(x.categories, categories) || !Object.values(x.categories).every(numeric)) return false;
  if (!Array.isArray(x.funLines) || x.funLines.length > 4 || !x.funLines.every(s => short(s, 140))) return false;
  for (const [key, size] of [['dayOfWeek', 7], ['hourOfDay', 24]] as const) if (x[key] !== undefined && (!Array.isArray(x[key]) || x[key].length !== size || !x[key].every(numeric))) return false;
  if (x.topProjects !== undefined && (!Array.isArray(x.topProjects) || x.topProjects.length > 3 || !x.topProjects.every(p => object(p) && exact(p, ['name', 'sessions']) && short(p.name, 60) && !/[\/]/.test(p.name) && numeric(p.sessions)))) return false;
  return true;
}
export function validCard(base64: unknown): base64 is string {
  if (typeof base64 !== 'string' || base64.length > MAX_BODY_BYTES || !/^[A-Za-z0-9+/]+={0,2}$/.test(base64) || base64.length % 4 !== 0) return false;
  try {
    const raw = atob(base64);
    if (raw.length < 32 || raw.slice(0, 8) !== '\x89PNG\r\n\x1a\n' || raw.slice(12, 16) !== 'IHDR') return false;
    const view = new DataView(Uint8Array.from(raw.slice(16, 24), c => c.charCodeAt(0)).buffer);
    const w = view.getUint32(0), h = view.getUint32(4);
    return (w === 1600 && h === 900) || (w === 1080 && h === 1080);
  } catch { return false; }
}
export function validPayload(x: unknown): x is PublishPayload {
  return object(x) && exact(x, ['stats', 'cardPng']) && validStats(x.stats) && validCard(x.cardPng);
}
