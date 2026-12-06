import type { Event, Session, Split, Stats } from './types.js';
import { BUCKETS, dominantGenre } from './categories.js';
import { enrichStory, type StorySession } from './story.js';
import { modelName } from './models.js';
import { estimatedTime } from './design.js';
import { addTally } from './phrases.js';
import { listPrice, PRICES_DATE } from './prices.js';

export const GAP_MS = 15 * 60 * 1000;
export const WINDOW_MS = 5 * 60 * 1000;
const dayKey = (d: Date): string => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const round = (n: number): number => Math.round(n * 10) / 10;
export function activeTime(timestamps: Date[], year?: number): number {
  const times = [...new Set(timestamps.map(t => t.getTime()).filter(Number.isFinite))].sort((a, b) => a - b);
  let total = 0;
  const start = year === undefined ? -Infinity : new Date(year, 0, 1).getTime();
  const end = year === undefined ? Infinity : new Date(year + 1, 0, 1).getTime();
  for (let i = 1; i < times.length; i++) {
    const before = times[i - 1]!, after = times[i]!;
    if (after - before <= GAP_MS) total += Math.max(0, Math.min(after, end) - Math.max(before, start));
  }
  return total;
}
export function streak(days: string[]): number {
  const ordinals = [...new Set(days.map(d => Date.parse(`${d}T00:00:00Z`) / 86400000))].sort((a, b) => a - b);
  let best = 0, current = 0, previous = -Infinity;
  for (const day of ordinals) { current = day === previous + 1 ? current + 1 : 1; best = Math.max(best, current); previous = day; }
  return best;
}
export function modelFamily(model: string): string {
  if (/claude/i.test(model)) return 'Claude';
  if (/gpt|codex|^o[134](?:-|$)/i.test(model)) return 'GPT';
  if (/gemini/i.test(model)) return 'Gemini';
  return 'Other';
}
/** Longest stretch of agent events after one prompt, ended by the next prompt or a gap over 15 minutes. */
export function longestRun(events: Event[]): number {
  let best = 0, start: number | undefined, last = 0;
  for (const event of events) {
    const at = +event.timestamp;
    if (event.prompt) { start = last = at; continue; }
    if (start === undefined) continue;
    if (at - last > GAP_MS) { start = undefined; continue; }
    last = at; best = Math.max(best, last - start);
  }
  return best;
}
function split(counts: Record<string, number>): Split[] {
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  return Object.entries(counts).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([name, count]) => ({ name, count, percent: round(count / total * 100) }));
}
export function computeStats(input: Session[], year: number, showProjects = false): Stats {
  const sessions = input.filter(s => s.start.getFullYear() === year || s.events?.some(e => e.timestamp.getFullYear() === year));
  const days = new Map<string, number>(), modelCounts: Record<string, number> = {}, agents: Record<string, number> = Object.create(null), projects: Record<string, number> = Object.create(null), categories: Record<string, number> = Object.fromEntries([...Object.keys(BUCKETS), 'other'].map(name => [name, 0]));
  const coverage = new Map<string, { agent: string; records: number; timedRecords: number; tokenRecords: number }>();
  const months = Array.from({ length: 12 }, () => ({ ms: 0, sessions: 0 }));
  const dow = Array<number>(7).fill(0), hours = Array<number>(24).fill(0);
  const story: StorySession[] = [];
  const namedModels = new Map<string, number>();
  let manners: Session['manners'], agreement: Session['agreement'];
  const promptReaders = new Set<string>(), replyReaders = new Set<string>();
  const windows = new Map<number, number>();
  let runMs = 0, untimed = 0, unprompted = 0;
  let ms = 0, inputTokens = 0, outputTokens = 0, reportedTokens = 0, hasCombinedTokens = false, cache = 0, totalSessions = 0, prompts = 0, knownTimes = 0, knownTokens = 0, knownPrompts = 0, manualDays = 0;
  let cost = 0, pricedTokens = 0;
  const cacheByAgent = new Map<string, { input: number; reads: number; records: number }>();
  for (const s of sessions) {
    const count = s.reportedSessions ?? 1;
    const covered = coverage.get(s.agent) ?? { agent: s.agent, records: 0, timedRecords: 0, tokenRecords: 0 };
    covered.records++; covered.timedRecords += Number(s.timeKnown !== false); covered.tokenRecords += Number(s.tokensKnown !== false || s.reportedTokens !== undefined); coverage.set(s.agent, covered);
    totalSessions += count; agents[s.agent] = (agents[s.agent] ?? 0) + count;
    if (s.promptsKnown !== false) { prompts += s.promptCount; knownPrompts++; }
    if (s.reportedTokens !== undefined) { reportedTokens += s.reportedTokens; hasCombinedTokens = true; knownTokens++; }
    else if (s.tokensKnown !== false) { inputTokens += s.inputTokens; outputTokens += s.outputTokens; knownTokens++; }
    cache += s.cacheReadTokens ?? 0;
    if (s.manners?.prompts) { manners = addTally(manners, s.manners); promptReaders.add(s.agent); }
    if (s.agreement?.replies) { agreement = addTally(agreement, s.agreement); replyReaders.add(s.agent); }
    if (s.cacheReadTokens !== undefined && s.reportedTokens === undefined && s.tokensKnown !== false) {
      const c = cacheByAgent.get(s.agent) ?? { input: 0, reads: 0, records: 0 };
      c.input += s.inputTokens; c.reads += s.cacheReadTokens; c.records++;
      cacheByAgent.set(s.agent, c);
    }
    if (!s.selfReported) for (const [model, usage] of Object.entries(s.usage ?? {})) {
      const usd = listPrice(model, usage);
      if (usd !== undefined) { cost += usd; pricedTokens += usage.input + usage.output + usage.cacheWrite; }
    }
    if (s.project && showProjects) projects[s.project] = (projects[s.project] ?? 0) + count;
    const category = s.topicHint && Object.hasOwn(categories, s.topicHint) ? s.topicHint : 'other';
    categories[category]!++;
    for (const [model, n] of Object.entries(s.models)) if (n > 0 && Number.isFinite(n)) { const family = modelFamily(model); modelCounts[family] = (modelCounts[family] ?? 0) + n; }
    // Per-model counts can be measured even when the aggregate input/output total is unknown.
    if (!s.selfReported) for (const [raw, tokens] of Object.entries(s.models)) {
      const name = modelName(raw);
      if (name && tokens > 0 && Number.isFinite(tokens)) namedModels.set(name, (namedModels.get(name) ?? 0) + tokens);
    }
    const inYear = s.events?.filter(e => e.timestamp.getFullYear() === year).sort((a, b) => +a.timestamp - +b.timestamp);
    const events = inYear?.map(e => e.timestamp);
    // A session without timestamps, or without a marked prompt, is missing data rather than idle.
    if (!events?.length) untimed++;
    else for (const window of new Set(events.map(d => Math.floor(+d / WINDOW_MS)))) windows.set(window, (windows.get(window) ?? 0) + 1);
    if (inYear?.some(e => e.prompt)) runMs = Math.max(runMs, longestRun(inYear));
    else unprompted++;
    const duration = events ? activeTime(events, year) : s.activeMs;
    if (s.timeKnown !== false) { ms += duration; knownTimes++; }
    if (s.selfReported) { manualDays = Math.max(manualDays, s.reportedActiveDays ?? 0); continue; }
    const dates = events?.length ? events : [s.start];
    const sessionModels: Record<string, number> = {};
    // A zero entry records an observed model, not invented usage. Splits above remain token-only.
    for (const [model, n] of Object.entries(s.models)) if (n >= 0 && Number.isFinite(n)) { const family = modelFamily(model); sessionModels[family] = (sessionModels[family] ?? 0) + n; }
    let run = 0, continuousMs = 0;
    if (events) for (let i = 1; i < events.length; i++) {
      const gap = +events[i]! - +events[i - 1]!;
      run = gap <= GAP_MS ? run + gap : 0; continuousMs = Math.max(continuousMs, run);
    }
    story.push({ month: dates[0]!.getMonth(), days: [...new Set(dates.map(dayKey))], project: s.projectKey ?? s.project, category: s.topicHint, duration: s.timeKnown !== false ? duration : undefined, continuousMs, models: sessionModels });
    for (const key of new Set(dates.map(dayKey))) days.set(key, (days.get(key) ?? 0) + 1);
    // One vote per session for the persona, not one per verbose agent log line.
    dow[s.start.getDay()]!++; hours[s.start.getHours()]!++;
    months[s.start.getMonth()]!.sessions++;
    if (events) {
      for (let i = 1; i < events.length; i++) {
        let cursor = +events[i - 1]!, end = +events[i]!;
        if (end - cursor > GAP_MS) continue;
        while (cursor < end) {
          const d = new Date(cursor), boundary = +new Date(d.getFullYear(), d.getMonth() + 1, 1);
          const until = Math.min(end, boundary);
          months[d.getMonth()]!.ms += until - cursor; cursor = until;
        }
      }
    } else if (s.timeKnown !== false) months[s.start.getMonth()]!.ms += duration;
  }
  const activity = (['toolCalls', 'agentRuns', 'compactions'] as const).map(key => ({ key, known: sessions.filter(s => s[key] !== undefined) }));
  const stats: Stats = {
    year, totalSessions, modelSplit: split(modelCounts).slice(0, 3), agentSplit: split(agents), categories, funLines: [],
    selfReported: sessions.some(s => s.selfReported), partialTokens: knownTokens < sessions.length, partialHours: knownTimes < sessions.length,
    coverage: [...coverage.values()].sort((a, b) => a.agent.localeCompare(b.agent)),
  };
  if (knownPrompts) stats.totalPrompts = prompts;
  if (knownTokens) {
    stats.totalTokens = inputTokens + outputTokens + reportedTokens;
    if (!hasCombinedTokens) { stats.inputTokens = inputTokens; stats.outputTokens = outputTokens; }
  }
  if (cache) stats.cacheReadTokens = cache;
  if (windows.size) stats.parallel = { peak: Math.max(...windows.values()), hours: round([...windows.values()].filter(n => n >= 2).length * WINDOW_MS / 3600000), partial: untimed > 0 };
  if (runMs >= 60000) stats.autonomousRun = { minutes: Math.round(runMs / 60000), partial: unprompted > 0 };
  if (pricedTokens) stats.apiCost = { usd: Math.round(cost * 100) / 100, partial: stats.partialTokens || hasCombinedTokens || pricedTokens < inputTokens + outputTokens, pricedAt: PRICES_DATE };
  // Readers default a missing cache counter to zero, so only agents with at least one recorded cache read enter the rate: no counter is not a 0% hit rate.
  const cached = [...cacheByAgent.values()].filter(c => c.reads > 0);
  const total = (key: 'input' | 'reads' | 'records') => cached.reduce((n, c) => n + c[key], 0);
  if (cached.length) stats.cacheHit = { percent: round(total('reads') / (total('reads') + total('input')) * 100), partial: total('records') < knownTokens };
  // A count some logs lack is partial; one no log holds stays absent, not zero.
  for (const { key, known } of activity) if (known.length) stats[key] = known.reduce((sum, s) => sum + s[key]!, 0);
  const partialActivity = activity.filter(a => a.known.length && a.known.length < sessions.length).map(a => a.key);
  if (partialActivity.length) stats.partialActivity = partialActivity;
  if (knownTimes) stats.estimatedHours = round(ms / 3600000);
  // We cannot know whether a manual total overlaps another agent's active days.
  if (days.size && !stats.selfReported) stats.activeDays = days.size;
  else if (sessions.length === 1 && manualDays) stats.activeDays = manualDays;
  if (days.size) {
    stats.longestStreak = streak([...days.keys()]);
    stats.busiestDay = [...days].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0]![0];
    stats.dayOfWeek = dow; stats.hourOfDay = hours;
    const count = dow.reduce((a, b) => a + b, 0);
    const peak = hours.indexOf(Math.max(...hours));
    stats.persona = (dow[0]! + dow[6]!) / count > .4 ? 'Weekend warrior' : peak >= 22 || peak <= 4 ? 'Night owl' : peak >= 5 && peak <= 9 ? 'Early bird' : peak >= 9 && peak < 17 ? '9 to 5er' : 'After-hours maker';
    const month = months.map((v, i) => ({ ...v, i })).sort((a, b) => b.ms - a.ms || b.sessions - a.sessions || a.i - b.i)[0]!;
    stats.topMonth = new Date(year, month.i, 1).toLocaleString('en-US', { month: 'long' });
  }
  if (showProjects && Object.keys(projects).length) stats.topProjects = Object.entries(projects).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 5).map(([name, sessions]) => ({ name: name.replace(/[\x00-\x1f<>\\/]/g, '').slice(0, 60) || 'Unnamed project', sessions }));
  stats.category = dominantGenre(categories);
  // An agent whose logs gave no text to match is unknown, not zero; with none at all the stat stays hidden.
  if (manners) stats.manners = { ...manners, partial: promptReaders.size < coverage.size };
  if (agreement) stats.agreement = { ...agreement, partial: replyReaders.size < coverage.size };
  enrichStory(stats, story);
  // Never truncate a ranking and accidentally label a top-N model the least-used.
  if (namedModels.size && namedModels.size <= 128) stats.modelUsage = [...namedModels].map(([name, tokens]) => ({ name, tokens })).sort((a, b) => b.tokens - a.tokens || a.name.localeCompare(b.name));
  const time = stats.estimatedHours === undefined ? undefined : estimatedTime(stats.estimatedHours);
  if (time && stats.agentSplit[0]) stats.funLines.push(`You spent ${time} with your coding agents this year`);
  if (stats.longestStreak !== undefined) stats.funLines.push(`Your longest streak: ${stats.longestStreak} days`);
  if (stats.topMonth) stats.funLines.push(`Most played month: ${stats.topMonth}`);
  return stats;
}
