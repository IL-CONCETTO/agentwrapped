import { dominantGenre, GENRE_NAMES } from './categories.js';
import type { Era, Stats } from './types.js';

export interface StorySession {
  month: number;
  days: string[];
  project?: string;
  category?: string;
  duration?: number;
  /** Only timestamped, uninterrupted runs can support "hours straight". */
  continuousMs?: number;
  models: Record<string, number>;
}
export const BADGES = ['Comeback Kid', 'Context Switcher', 'Marathoner', 'Loyalist', 'Sprinter', 'Weekend warrior', 'Night owl', 'Early bird', '9 to 5er', 'After-hours maker'];
const HOUR = 3600000;
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const add = (counts: Record<string, number>, key: string, n = 1) => { counts[key] = (counts[key] ?? 0) + n; };
const number = (n: number) => Math.round(n * 10) / 10;

export function hasComeback(days: string[]): boolean {
  const dates = [...new Set(days)].map(day => Date.parse(`${day}T00:00:00Z`) / 86400000).sort((a, b) => a - b);
  let comeback = false, run = 1;
  for (let i = 1; i < dates.length; i++) {
    const gap = dates[i]! - dates[i - 1]!;
    if (gap >= 30) { comeback = true; run = 1; }
    else if (gap === 1) run++;
    else { comeback = false; run = 1; }
    if (comeback && run >= 7) return true;
  }
  return false;
}

/** Gaps break eras. Keep at most the three busiest runs, never invent missing months. */
export function yearEras(facts: StorySession[]): Era[] {
  const classified = facts.filter(fact => fact.category && Object.hasOwn(GENRE_NAMES, fact.category)).length;
  const months = Array.from({ length: 12 }, () => ({ sessions: 0, genres: Object.create(null) as Record<string, number>, models: Object.create(null) as Record<string, number> }));
  for (const fact of facts) {
    const month = months[fact.month]!;
    month.sessions++;
    if (fact.category) add(month.genres, fact.category);
    for (const [model, tokens] of Object.entries(fact.models)) if (model !== 'Other') add(month.models, model, tokens);
  }
  const groups: Era[] = [];
  for (const [index, month] of months.entries()) {
    if (!month.sessions) continue;
    const genre = classified >= 10 ? dominantGenre(month.genres, 1) : undefined;
    const ranked = Object.entries(month.models).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
    const model = ranked[0] && ranked[0][1] > (ranked[1]?.[1] ?? 0) ? ranked[0][0] : undefined;
    const theme = genre ?? model;
    if (!theme) continue;
    const kind = genre ? 'genre' : 'model';
    const previous = groups.at(-1);
    if (previous && previous.endMonth === index - 1 && previous.theme === theme && previous.kind === kind) {
      previous.endMonth = index; previous.sessions += month.sessions;
    } else groups.push({ startMonth: index, endMonth: index, theme, kind, sessions: month.sessions });
  }
  const key = (era: Era) => `${era.kind}:${era.theme}`;
  if (new Set(groups.map(key)).size < 2) return [];
  const ranked = [...groups].sort((a, b) => b.sessions - a.sessions || a.startMonth - b.startMonth);
  const selected = ranked.slice(0, 3);
  if (new Set(selected.map(key)).size < 2) selected[selected.length - 1] = ranked.find(era => key(era) !== key(selected[0]!))!;
  return selected.sort((a, b) => a.startMonth - b.startMonth);
}

export function enrichStory(stats: Stats, facts: StorySession[]): void {
  if (!facts.length) return;
  const dayProjects = new Map<string, Set<string>>();
  const durations: number[] = [], modelHours: Record<string, number> = Object.create(null), modelTotals: Record<string, number> = Object.create(null), allModels = new Set<string>();
  let longestSession = 0, continuous = 0;
  for (const fact of facts) {
    if (fact.project) for (const day of fact.days) {
      const projects = dayProjects.get(day) ?? new Set<string>();
      projects.add(fact.project); dayProjects.set(day, projects);
    }
    const models = Object.keys(fact.models).filter(name => name !== 'Other' && fact.models[name]! > 0);
    models.forEach(name => allModels.add(name));
    for (const [name, tokens] of Object.entries(fact.models)) add(modelTotals, name, tokens);
    if (fact.duration !== undefined) {
      durations.push(fact.duration); longestSession = Math.max(longestSession, fact.duration);
      // No token-weighted invented hours: only a session with one observed family qualifies.
      if (models.length === 1 && !fact.models.Other) add(modelHours, models[0]!, fact.duration / HOUR);
    }
    continuous = Math.max(continuous, fact.continuousMs ?? 0);
  }
  const projects = Math.max(0, ...[...dayProjects.values()].map(set => set.size));
  const sorted = [...durations].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  const median = sorted.length ? sorted.length % 2 ? sorted[middle]! : (sorted[middle - 1]! + sorted[middle]!) / 2 : undefined;
  const leader = Object.entries(modelTotals).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0];
  const top = leader ? { name: leader[0], count: leader[1] } : undefined;
  const tokenTotal = Object.values(modelTotals).reduce((sum, n) => sum + n, 0);
  const loyal = !!top && top.name !== 'Other' && top.count / tokenTotal > .9;
  // Most distinctive first; time-of-week persona is a fallback, never more than two badges.
  // Sprinter requires five measured sessions; manual totals never earn behavioral badges.
  const earned = [
    hasComeback(facts.flatMap(fact => fact.days)) ? 'Comeback Kid' : undefined,
    projects >= 4 ? 'Context Switcher' : undefined,
    longestSession > 4 * HOUR ? 'Marathoner' : undefined,
    loyal ? 'Loyalist' : undefined,
    sorted.length >= 5 && median !== undefined && median < HOUR / 3 ? 'Sprinter' : undefined,
    stats.persona,
  ].filter((badge): badge is string => !!badge);
  if (earned.length) stats.badges = earned.slice(0, 2);
  const candidates: { score: number; text: string }[] = [];
  if (continuous > 4 * HOUR) candidates.push({ score: continuous / (4 * HOUR), text: `Your longest marathon: ${number(continuous / HOUR)} estimated hours straight.` });
  if (projects >= 4) candidates.push({ score: projects / 4, text: `${projects} projects juggled in a single day.` });
  if (loyal && modelHours[top!.name]! >= 20) candidates.push({ score: modelHours[top!.name]! / 20, text: `You and ${top!.name} spent ${number(modelHours[top!.name]!)} estimated hours together. It got serious.` });
  const weekdays = stats.dayOfWeek;
  if (weekdays && facts.length >= 10) {
    const total = weekdays.reduce((sum, n) => sum + n, 0), count = Math.max(...weekdays), day = weekdays.indexOf(count), percent = number(count / total * 100);
    if (percent >= 35) candidates.push({ score: percent / 35, text: `${['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][day]}s are yours. ${percent}% of sessions started that day.` });
  }
  candidates.sort((a, b) => b.score - a.score);
  if (candidates[0]) stats.wildCard = candidates[0].text;
  const eras = yearEras(facts);
  if (eras.length >= 2) {
    stats.eras = eras;
    const strongest = [...eras].sort((a, b) => b.sessions - a.sessions || a.startMonth - b.startMonth)[0]!;
    const theme = strongest.kind === 'genre' ? GENRE_NAMES[strongest.theme]! : strongest.theme;
    stats.eraLine = `${stats.year} in ${eras.length === 2 ? 'two' : 'three'} eras. ${MONTHS[strongest.startMonth]} began your ${theme}${/era$/i.test(theme) ? '' : ' era'}.`;
  }
  if (allModels.size >= 2) stats.modelsTried = allModels.size;
}
