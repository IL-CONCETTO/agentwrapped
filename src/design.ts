import type { Split } from './types.js';
export const PALETTE = ['#AA8BFF', '#F0EEE6', '#777380', '#45404F'];
export function headlineLines(persona?: string): [string, string] {
  switch (persona) {
    case 'Night owl': return ['You built', 'past midnight.'];
    case 'Weekend warrior': return ['Your weekends', 'had a side project.'];
    case 'Early bird': return ['You built', 'before the world woke.'];
    case '9 to 5er': return ['You made', 'the hours count.'];
    default: return ['You kept', 'building.'];
  }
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
