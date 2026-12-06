import type { Stats } from './types.js';
import { BADGES } from './story.js';
import { GENRE_NAMES } from './categories.js';
import { modelName } from './models.js';

export const MAX_BODY_BYTES = 600 * 1024;
export interface PublishPayload { stats: Stats; cardPng: string; squarePng: string; storyPng: string }
const object = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x);
const numeric = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x) && x >= 0 && x <= 1e15;
const short = (x: unknown, max = 80): x is string => typeof x === 'string' && x.length > 0 && x.length <= max && !/[\x00-\x1f<>\\]/.test(x);
const exact = (x: Record<string, unknown>, keys: string[]) => Object.keys(x).every(k => keys.includes(k));
const categories = ['refactor', 'bug fix', 'tests', 'new feature', 'docs', 'config/devops', 'UI/css', 'data/sql', 'other'];
function splits(x: unknown, models: boolean): boolean {
  return Array.isArray(x) && x.length <= (models ? 3 : 24) && x.every(s => object(s) && exact(s, ['name', 'count', 'percent']) && short(s.name, 80) && !/[\/]/.test(s.name) && (!models || ['Claude', 'GPT', 'Gemini', 'Other'].includes(s.name)) && numeric(s.count) && numeric(s.percent) && s.percent <= 100);
}
export function validStats(x: unknown): x is Stats {
  if (!object(x) || !exact(x, ['year', 'totalSessions', 'totalPrompts', 'inputTokens', 'outputTokens', 'totalTokens', 'cacheReadTokens', 'apiCost', 'cacheHit', 'estimatedHours', 'activeDays', 'longestStreak', 'busiestDay', 'topMonth', 'topProjects', 'modelSplit', 'modelUsage', 'agentSplit', 'dayOfWeek', 'hourOfDay', 'persona', 'category', 'categories', 'funLines', 'selfReported', 'partialTokens', 'partialHours', 'badges', 'wildCard', 'eras', 'eraLine', 'modelsTried', 'coverage', 'excludedBackgroundSessions', 'parallel', 'autonomousRun', 'toolCalls', 'agentRuns', 'compactions', 'partialActivity', 'manners', 'agreement'])) return false;
  if (!Number.isInteger(x.year) || (x.year as number) < 2000 || (x.year as number) > 9998 || !numeric(x.totalSessions)) return false;
  for (const key of ['totalPrompts', 'inputTokens', 'outputTokens', 'totalTokens', 'cacheReadTokens', 'estimatedHours', 'activeDays', 'longestStreak', 'excludedBackgroundSessions', 'toolCalls', 'agentRuns', 'compactions']) if (x[key] !== undefined && !numeric(x[key])) return false;
  for (const key of ['selfReported', 'partialTokens', 'partialHours']) if (typeof x[key] !== 'boolean') return false;
  if (!splits(x.modelSplit, true) || !splits(x.agentSplit, false)) return false;
  if (x.modelUsage !== undefined && (!Array.isArray(x.modelUsage) || !x.modelUsage.length || x.modelUsage.length > 128 || !x.modelUsage.every(m => object(m) && exact(m, ['name', 'tokens']) && typeof m.name === 'string' && modelName(m.name) === m.name && numeric(m.tokens) && m.tokens > 0) || new Set(x.modelUsage.map(m => m.name)).size !== x.modelUsage.length)) return false;
  if (x.apiCost !== undefined && !(object(x.apiCost) && exact(x.apiCost, ['usd', 'partial', 'pricedAt']) && numeric(x.apiCost.usd) && typeof x.apiCost.partial === 'boolean' && typeof x.apiCost.pricedAt === 'string' && /^\d{4}-\d\d-\d\d$/.test(x.apiCost.pricedAt))) return false;
  if (x.cacheHit !== undefined && !(object(x.cacheHit) && exact(x.cacheHit, ['percent', 'partial']) && numeric(x.cacheHit.percent) && x.cacheHit.percent <= 100 && typeof x.cacheHit.partial === 'boolean')) return false;
  const activity = ['toolCalls', 'agentRuns', 'compactions'];
  if (!activity.every(key => x[key] === undefined || Number.isInteger(x[key]))) return false;
  if (x.partialActivity !== undefined && (!Array.isArray(x.partialActivity) || !x.partialActivity.length || new Set(x.partialActivity).size !== x.partialActivity.length || !x.partialActivity.every(key => activity.includes(key) && x[key] !== undefined))) return false;
  if (x.busiestDay !== undefined && (typeof x.busiestDay !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(x.busiestDay))) return false;
  if (x.topMonth !== undefined && !['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'].includes(x.topMonth as string)) return false;
  if (x.persona !== undefined && !['Weekend warrior', 'Night owl', 'Early bird', '9 to 5er', 'After-hours maker'].includes(x.persona as string)) return false;
  if (x.category !== undefined && !categories.includes(x.category as string)) return false;
  if (!object(x.categories) || !exact(x.categories, categories) || !Object.values(x.categories).every(numeric)) return false;
  if (!Array.isArray(x.funLines) || x.funLines.length > 4 || !x.funLines.every(s => short(s, 140))) return false;
  for (const [key, size] of [['dayOfWeek', 7], ['hourOfDay', 24]] as const) if (x[key] !== undefined && (!Array.isArray(x[key]) || x[key].length !== size || !x[key].every(numeric))) return false;
  if (x.topProjects !== undefined && (!Array.isArray(x.topProjects) || x.topProjects.length > 5 || !x.topProjects.every(p => object(p) && exact(p, ['name', 'sessions']) && short(p.name, 60) && !/[\/]/.test(p.name) && numeric(p.sessions)))) return false;
  if (x.badges !== undefined && (!Array.isArray(x.badges) || x.badges.length > 2 || new Set(x.badges).size !== x.badges.length || !x.badges.every(b => BADGES.includes(b)))) return false;
  if (x.wildCard !== undefined && !short(x.wildCard, 160)) return false;
  if (x.eraLine !== undefined && !short(x.eraLine, 160)) return false;
  if (x.modelsTried !== undefined && (!Number.isInteger(x.modelsTried) || (x.modelsTried as number) < 2 || (x.modelsTried as number) > 3)) return false;
  if (x.eras !== undefined && (!Array.isArray(x.eras) || x.eras.length < 2 || x.eras.length > 3 || !x.eras.every(e => object(e) && exact(e, ['startMonth', 'endMonth', 'theme', 'kind', 'sessions']) && Number.isInteger(e.startMonth) && Number.isInteger(e.endMonth) && (e.startMonth as number) >= 0 && (e.endMonth as number) <= 11 && (e.endMonth as number) >= (e.startMonth as number) && numeric(e.sessions) && (e.kind === 'genre' ? typeof e.theme === 'string' && Object.hasOwn(GENRE_NAMES, e.theme) : e.kind === 'model' && ['Claude', 'GPT', 'Gemini'].includes(e.theme as string))))) return false;
  if (x.parallel !== undefined && !(object(x.parallel) && exact(x.parallel, ['peak', 'hours', 'partial']) && Number.isInteger(x.parallel.peak) && (x.parallel.peak as number) >= 1 && (x.parallel.peak as number) <= 100000 && numeric(x.parallel.hours) && x.parallel.hours <= 8784 && typeof x.parallel.partial === 'boolean')) return false;
  if (x.autonomousRun !== undefined && !(object(x.autonomousRun) && exact(x.autonomousRun, ['minutes', 'partial']) && Number.isInteger(x.autonomousRun.minutes) && (x.autonomousRun.minutes as number) >= 1 && (x.autonomousRun.minutes as number) <= 527040 && typeof x.autonomousRun.partial === 'boolean')) return false;
  if (x.coverage !== undefined && (!Array.isArray(x.coverage) || x.coverage.length > 24 || !x.coverage.every(c => object(c) && exact(c, ['agent', 'records', 'timedRecords', 'tokenRecords']) && short(c.agent, 80) && numeric(c.records) && numeric(c.timedRecords) && numeric(c.tokenRecords) && c.timedRecords <= c.records && c.tokenRecords <= c.records))) return false;
  for (const [key, counts] of [['manners', ['prompts', 'swears', 'please', 'thanks']], ['agreement', ['replies', 'count']]] as const) {
    const tally = x[key];
    if (tally !== undefined && !(object(tally) && exact(tally, [...counts, 'partial']) && typeof tally.partial === 'boolean' && counts.every(count => Number.isInteger(tally[count])) && numeric(tally[counts[0]]) && (tally[counts[0]] as number) > 0 && counts.every(count => numeric(tally[count])))) return false;
  }
  return true;
}
export function validCard(base64: unknown, format?: 'wide' | 'square' | 'story'): base64 is string {
  if (typeof base64 !== 'string' || base64.length > MAX_BODY_BYTES || !/^[A-Za-z0-9+/]+={0,2}$/.test(base64) || base64.length % 4 !== 0) return false;
  try {
    const raw = atob(base64);
    if (raw.length < 32 || raw.slice(0, 8) !== '\x89PNG\r\n\x1a\n' || raw.slice(12, 16) !== 'IHDR') return false;
    const view = new DataView(Uint8Array.from(raw.slice(16, 24), c => c.charCodeAt(0)).buffer);
    const w = view.getUint32(0), h = view.getUint32(4);
    const sizes = { wide: [1600, 900], square: [1080, 1080], story: [1080, 1920] };
    return (format ? [sizes[format]] : Object.values(sizes)).some(([width, height]) => w === width && h === height);
  } catch { return false; }
}
export function validPayload(x: unknown): x is PublishPayload {
  return object(x) && exact(x, ['stats', 'cardPng', 'squarePng', 'storyPng']) && validStats(x.stats) && validCard(x.cardPng, 'wide') && validCard(x.squarePng, 'square') && validCard(x.storyPng, 'story');
}
