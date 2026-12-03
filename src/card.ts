import { readFile } from 'node:fs/promises';
import satori from 'satori';
import { Resvg } from '@resvg/resvg-js';
import { APP_NAME, BRAND_NAME, BRAND_URL } from './brand.js';
import { headlineLines, modelRing } from './design.js';
import type { Stats } from './types.js';

const INK = '#F0EEE6', MUTED = '#A4A29D';
function el(style: Record<string, unknown>, ...children: any[]): any { return { type: 'div', props: { style: { display: 'flex', ...style }, children: children.flat().filter(c => c !== undefined) } }; }
const compact = (n: number) => Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 }).format(n);
function at(x: number, y: number, style: Record<string, unknown>, ...children: any[]): any { return el({ position: 'absolute', left: x, top: y, ...style }, ...children); }
const label = (text: string, x: number, y: number, extra = {}) => at(x, y, { fontSize: 15, letterSpacing: 3, textTransform: 'uppercase', color: MUTED, ...extra }, text);

function backdrop(w: number, h: number): string {
  let seed = 327;
  const random = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const specks = Array.from({ length: 130 }, () => `<circle cx="${(random() * 92).toFixed(2)}" cy="${(random() * 92).toFixed(2)}" r="${(.2 + random() * .4).toFixed(2)}" fill="#fff" opacity="${(.02 + random() * .065).toFixed(3)}"/>`).join('');
  return `<defs><radialGradient id="glow-left"><stop stop-color="#AA8BFF" stop-opacity=".14"/><stop offset="1" stop-color="#AA8BFF" stop-opacity="0"/></radialGradient><radialGradient id="violet"><stop stop-color="#9C6DFF" stop-opacity=".2"/><stop offset="1" stop-color="#9C6DFF" stop-opacity="0"/></radialGradient><radialGradient id="glow-bottom"><stop stop-color="#AA8BFF" stop-opacity=".12"/><stop offset="1" stop-color="#AA8BFF" stop-opacity="0"/></radialGradient><pattern id="grain" width="92" height="92" patternUnits="userSpaceOnUse">${specks}</pattern></defs><rect width="${w}" height="${h}" fill="#0B0B0F"/><ellipse cx="${w * .22}" cy="${h * .56}" rx="${w * .45}" ry="${h * .65}" fill="url(#glow-left)"/><ellipse cx="${w * .91}" cy="${h * .19}" rx="${w * .4}" ry="${h * .7}" fill="url(#violet)"/><ellipse cx="${w * .7}" cy="${h * .91}" rx="${w * .4}" ry="${h * .38}" fill="url(#glow-bottom)"/><rect width="${w}" height="${h}" fill="url(#grain)"/>`;
}
export async function renderCard(stats: Stats, square = false): Promise<Buffer> {
  const w = square ? 1080 : 1600, h = square ? 1080 : 900;
  const [regular, bold, serif] = await Promise.all(['Inter-Regular.ttf', 'Inter-Bold.ttf', 'InstrumentSerif-Regular.ttf'].map(f => readFile(new URL(`../assets/${f}`, import.meta.url))));
  const hasTime = stats.estimatedHours !== undefined;
  const hero = hasTime ? stats.estimatedHours! >= 10000 ? compact(stats.estimatedHours!) : stats.estimatedHours!.toLocaleString('en-US', { maximumFractionDigits: 1 }) : compact(stats.totalSessions);
  const heroSize = hero.length >= 5 ? square ? 205 : 230 : hero.length === 4 ? square ? 250 : 280 : square ? 302 : 354;
  const title = headlineLines(stats.persona);
  const titleSize = square ? 88 : 102;
  const ringSize = square ? 570 : 500;
  const ring = stats.modelSplit.length ? { type: 'img', props: { src: `data:image/svg+xml;base64,${Buffer.from(modelRing(stats.modelSplit, ringSize)).toString('base64')}`, width: ringSize, height: ringSize, style: { position: 'absolute', left: square ? -30 : 14, top: square ? 330 : 320, opacity: .7 } } } : undefined;
  const artist = stats.modelSplit[0];
  const root = el({ width: w, height: h, color: INK, fontFamily: 'Inter', position: 'relative', overflow: 'hidden' },
    ring,
    label(APP_NAME, square ? 64 : 76, 50, { fontWeight: 700, color: INK, fontSize: 17, letterSpacing: 2 }),
    label(`${stats.year} / ON RECORD`, square ? 800 : 1330, 52, { fontSize: 14, letterSpacing: 2 }),
    at(square ? 63 : 75, square ? 105 : 91, { fontFamily: 'Instrument Serif', fontSize: titleSize, width: square ? 950 : 1300, lineHeight: .88, flexDirection: 'column' }, title.map(line => el({}, line))),
    label('YOUR YEAR. COUNTED, NOT COMPARED.', square ? 66 : 80, square ? 294 : 304, { fontSize: 12, letterSpacing: 3.5 }),
    at(square ? 20 : 23, square ? 365 : 350, { fontWeight: 700, fontSize: heroSize, letterSpacing: -22, lineHeight: 1, width: square ? 720 : 790, color: '#E4FFBC', transform: 'rotate(-4deg)' }, hero),
    label(`${hasTime ? 'ESTIMATED HOURS' : 'SESSIONS'}${stats.partialHours && hasTime ? ' / PARTIAL LOGS' : ''}`, square ? 83 : 91, square ? 680 : 710, { fontSize: square ? 14 : 16, letterSpacing: 4 }),
    at(112, square ? 851 : 764, { border: '1px solid #AA8BFF', background: '#17151F', borderRadius: 50, padding: '10px 23px', fontSize: 17, letterSpacing: 1, color: INK, transform: 'rotate(-5deg)' }, stats.persona ?? (stats.selfReported ? 'Self-reported' : 'You kept showing up.')),
    hasTime ? at(square ? 799 : 1250, square ? 312 : 258, { flexDirection: 'column', transform: 'rotate(3deg)' }, el({ fontSize: square ? 100 : 113, fontWeight: 700, lineHeight: 1, letterSpacing: -6, color: INK }, compact(stats.totalSessions)), el({ fontSize: 13, letterSpacing: 3, color: MUTED, marginTop: 12 }, 'SESSIONS')) : undefined,
    stats.totalTokens !== undefined ? at(square ? 697 : 1280, square ? 515 : 427, { flexDirection: 'column' }, el({ fontSize: square ? 82 : 88, fontWeight: 700, letterSpacing: -5, lineHeight: 1 }, compact(stats.totalTokens)), el({ fontSize: 13, letterSpacing: 3, color: MUTED, marginTop: 10 }, stats.partialTokens ? 'TOKENS / PARTIAL' : 'TOKENS'), el({ fontSize: 11, color: MUTED, marginTop: 8 }, stats.selfReported ? 'includes self-reported totals' : 'cache reads excluded')) : undefined,
    stats.longestStreak !== undefined ? at(square ? 112 : 856, square ? 700 : 491, { flexDirection: 'column', transform: 'rotate(-3deg)' }, el({ alignItems: 'baseline', gap: 10 }, el({ fontSize: square ? 76 : 90, fontWeight: 700, letterSpacing: -4, color: INK, lineHeight: 1 }, String(stats.longestStreak)), el({ fontFamily: 'Instrument Serif', fontSize: 38 }, 'days')), el({ fontSize: 13, letterSpacing: 3, color: MUTED, marginTop: 13 }, 'LONGEST STREAK')) : undefined,
    stats.topMonth ? at(square ? 598 : 1100, square ? 775 : 675, { flexDirection: 'column' }, el({ fontFamily: 'Instrument Serif', fontSize: square ? 55 : 62, lineHeight: 1 }, stats.topMonth), el({ fontSize: 12, letterSpacing: 3, color: MUTED, marginTop: 13 }, 'MOST PLAYED MONTH')) : undefined,
    artist ? at(square ? 82 : 825, square ? 926 : 315, { flexDirection: 'column' }, el({ fontSize: 12, color: MUTED, letterSpacing: 3, marginBottom: 8 }, 'YOUR TOP ARTIST'), el({ fontSize: square ? 30 : 37, fontWeight: 700, letterSpacing: -1 }, `${artist.name} / ${artist.percent}%`)) : undefined,
    stats.category ? label(`GENRE / ${stats.category}`, square ? 598 : 1140, square ? 872 : 600, { fontSize: 12, letterSpacing: 2 }) : undefined,
    stats.selfReported ? label('INCLUDES SELF-REPORTED TOTALS', square ? 80 : 822, square ? 712 : 770, { fontSize: 10, letterSpacing: 1.5 }) : undefined,
    stats.topProjects?.length ? label(`PROJECTS / ${stats.topProjects.map(p => p.name.slice(0, 16)).join(' · ')}`, square ? 80 : 822, square ? 1000 : 805, { fontSize: 10, letterSpacing: .5 }) : undefined,
    at(square ? 66 : 78, square ? 1024 : 838, { color: MUTED, fontSize: 12, letterSpacing: 2 }, `${APP_NAME} / ${stats.year}`),
    at(square ? 838 : 1356, square ? 1004 : 813, { flexDirection: 'column', alignItems: 'flex-end', color: INK, opacity: .6 }, el({ fontSize: 17, fontWeight: 700 }, `made by ${BRAND_NAME}`), el({ fontSize: 13, marginTop: 5 }, BRAND_URL)),
  );
  let svg = await satori(root, { width: w, height: h, fonts: [{ name: 'Inter', data: regular!, weight: 400, style: 'normal' }, { name: 'Inter', data: bold!, weight: 700, style: 'normal' }, { name: 'Instrument Serif', data: serif!, weight: 400, style: 'normal' }] });
  svg = svg.replace(/(<svg\b[^>]*>)/, `$1${backdrop(w, h)}`);
  return Buffer.from(new Resvg(svg, { font: { loadSystemFonts: false } }).render().asPng());
}
