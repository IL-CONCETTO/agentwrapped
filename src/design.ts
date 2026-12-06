import type { Split, Stats } from './types.js';
export const PALETTE = ['#AA8BFF', '#F0EEE6', '#777380', '#45404F'];
export const BUILD_PALETTE = { paper: '#eeeadd', ink: '#171c16', orange: '#e94e2d', acid: '#d5e963' } as const;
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
/** The headline figure: whole hours, minutes under one hour, and sessions when no time was recorded or it rounds to nothing. */
export function heroStat(stats: Pick<Stats, 'estimatedHours' | 'totalSessions'>): { value: number; unit: 'hour' | 'minute' | 'session' } {
  const hours = stats.estimatedHours ?? 0, minutes = Math.round(hours * 60);
  if (hours >= 1) return { value: Math.round(hours), unit: 'hour' };
  return minutes > 0 ? { value: minutes, unit: 'minute' } : { value: stats.totalSessions, unit: 'session' };
}
/** Time in words, such as "24 estimated minutes"; undefined when it rounds to nothing. */
export function estimatedTime(hours: number): string | undefined {
  const minutes = Math.round(hours * 60);
  return hours >= 1 ? `${hours} ${plural(hours, 'estimated hour')}` : minutes > 0 ? `${minutes} ${plural(minutes, 'estimated minute')}` : undefined;
}
/** Swears and polite words per 100 prompts read, and a fixed tier from which one leads. */
export function mannersScore(m: NonNullable<Stats['manners']>): { swears: number; polite: number; tier: string } {
  const per100 = (n: number) => Math.round(n / m.prompts * 1000) / 10;
  const swears = per100(m.swears), polite = per100(m.please + m.thanks);
  return { swears, polite, tier: !m.swears && !(m.please + m.thanks) ? 'All business' : !m.swears ? 'Spotless record' : polite > swears ? 'Mostly manners' : 'Salty, still shipping' };
}
/** A run length in whole minutes, as `19h 53m`. */
export const runLength = (minutes: number): string => minutes < 60 ? `${minutes}m` : `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
export const plural = (n: number, word: string): string => n === 1 ? word : `${word}${word === word.toUpperCase() ? 'S' : 's'}`;
export function cardDisclosure(stats: Pick<Stats, 'totalTokens' | 'selfReported'> & Partial<Pick<Stats, 'partialTokens'>>): string {
  return [stats.totalTokens !== undefined ? stats.selfReported ? '¹ Cache inclusion not verified.' : '¹ Cache reads excluded.' : '', stats.partialTokens ? 'Partial logs.' : '', stats.selfReported ? 'Includes self-reported totals.' : ''].filter(Boolean).join(' ');
}
/** Decorative prompt/branch artwork, not a statistical chart. */
export function buildArtwork(size: number): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 400 400"><path d="M42 0H340L400 60V340L340 400H60L0 340V42Z" fill="${BUILD_PALETTE.ink}"/><path d="m72 100 90 90-90 90" fill="none" stroke="${BUILD_PALETTE.paper}" stroke-width="26"/><path d="M210 272h115v27H210Z" fill="${BUILD_PALETTE.acid}"/><path d="M275 34v65h65" fill="none" stroke="${BUILD_PALETTE.acid}" stroke-width="17"/><path d="M214 137h111m-111 29h69" stroke="${BUILD_PALETTE.paper}" stroke-width="8" opacity=".3"/><path d="M28 320h52v52" fill="none" stroke="${BUILD_PALETTE.orange}" stroke-width="13"/><path d="M311 325v45m-23-23h46" stroke="${BUILD_PALETTE.acid}" stroke-width="9"/></svg>`;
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
