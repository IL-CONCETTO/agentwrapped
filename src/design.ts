import type { Split, Stats } from './types.js';
export const PALETTE = ['#AA8BFF', '#F0EEE6', '#777380', '#45404F'];
export const RECORD_PALETTE = { paper: '#eeeadd', ink: '#171c16', orange: '#e94e2d', acid: '#d5e963' } as const;
export const HEADLINES: Record<string, [string, string][]> = {
  'Night owl': [['You built', 'past midnight.'], ['Your nights', 'had a side project.'], ['After dark,', 'you kept building.']],
  'Weekend warrior': [['Your weekends', 'had a side project.'], ['Weekends were', 'for building.'], ['Your days off', 'had other plans.']],
  'Early bird': [['You built', 'before the world woke.'], ['Early hours.', 'A year of building.'], ['You gave mornings', 'a side project.']],
  '9 to 5er': [['You made', 'the hours count.'], ['You clocked in.', 'You kept building.'], ['Day by day,', 'you kept building.']],
  'After-hours maker': [['After hours,', 'you kept building.'], ['Your evenings', 'had other plans.'], ['You made time.', 'Then made things.']],
  'Marathoner': [['Long runs.', 'Real momentum.'], ['You settled in.', 'And kept building.']],
  'Context Switcher': [['Many projects.', 'One very busy you.'], ['Your year', 'had range.']],
  'Loyalist': [['You found', 'your headliner.'], ['Same headliner.', 'A year of building.']],
  'Comeback Kid': [['Back again.', 'And building.'], ['You came back.', 'Then kept going.']],
  'Sprinter': [['Short bursts.', 'A year of building.'], ['A little time.', 'A lot of starts.']],
};
/** FNV-1a over non-private, stable stats. No random, clock or machine-dependent input. */
export function headlineLines(persona?: string, stats?: Stats): [string, string] {
  const variants = HEADLINES[persona ?? ''] ?? [['You kept', 'building.'], ['Your year.', 'Still building.']];
  let hash = 2166136261;
  if (stats) for (const char of JSON.stringify([stats.year, stats.totalSessions, stats.totalTokens, stats.estimatedHours, stats.activeDays, stats.modelSplit, stats.badges])) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619) >>> 0;
  return variants[stats ? hash % variants.length : 0]!;
}
export const heroNumber = (n: number): string => Math.round(n).toLocaleString('en-US', { maximumFractionDigits: 0 });
export const plural = (n: number, word: string): string => n === 1 ? word : `${word}${word === word.toUpperCase() ? 'S' : 's'}`;
/** Decorative record grooves, not a chart. Shared by the web and PNG artwork. */
export function recordArtwork(size: number): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 400 400"><circle cx="200" cy="200" r="198" fill="${RECORD_PALETTE.ink}"/>${Array.from({ length: 18 }, (_, i) => `<circle cx="200" cy="200" r="${80 + i * 6.3}" fill="none" stroke="${RECORD_PALETTE.paper}" stroke-opacity="${i % 3 === 0 ? '.3' : '.1'}" stroke-width="1"/>`).join('')}<path d="M75 48A190 190 0 0 1 330 65L244 153A67 67 0 0 0 157 149Z" fill="${RECORD_PALETTE.paper}" opacity=".07"/><circle cx="200" cy="200" r="65" fill="${RECORD_PALETTE.orange}"/><path d="M200 158v84m-42-42h84m-72-30 60 60m-60 0 60-60" stroke="${RECORD_PALETTE.ink}" stroke-width="12"/><circle cx="200" cy="200" r="9" fill="${RECORD_PALETTE.paper}"/></svg>`;
}
export function headline(persona?: string): string {
  return headlineLines(persona).join(' ');
}
/** Percent-length arcs, not invented data. Missing models = no ring. */
export function modelRing(models: Split[], size: number): string {
  let offset = 0;
  const arcs = models.map((m, i) => {
    const length = Math.max(0, Math.min(100 - offset, m.percent));
    const circumference = 2 * Math.PI * 96;
    const circle = `<circle cx="100" cy="100" r="96" fill="none" stroke="${PALETTE[i]}" stroke-width="0.8" stroke-dasharray="${length / 100 * circumference} ${(100 - length) / 100 * circumference}" stroke-dashoffset="${-offset / 100 * circumference}" transform="rotate(-90 100 100)"/>`;
    offset += length; return circle;
  }).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 200 200"><circle cx="100" cy="100" r="96" fill="none" stroke="#393B3E" stroke-width="0.35"/>${arcs}<circle cx="100" cy="100" r="91" fill="none" stroke="#777" stroke-opacity="0.18" stroke-width="0.25"/></svg>`;
}
