import { readFile } from 'node:fs/promises';
import satori from 'satori';
import { Resvg } from '@resvg/resvg-js';
import sharp from 'sharp';
import { APP_NAME, BRAND_NAME, BRAND_URL } from './brand.js';
import { headlineLines, heroNumber, modelRing } from './design.js';
import { GENRE_NAMES } from './categories.js';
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
export type CardFormat = 'wide' | 'square' | 'story';
export interface RenderedCards { wide: Buffer; square: Buffer; story: Buffer }
export async function renderCards(stats: Stats): Promise<RenderedCards> {
  const [wide, square, story] = await Promise.all([renderCard(stats), renderCard(stats, 'square'), renderCard(stats, 'story')]);
  return { wide, square, story };
}
export async function renderCard(stats: Stats, format: CardFormat | boolean = 'wide'): Promise<Buffer> {
  const square = format === true || format === 'square', story = format === 'story';
  const w = square || story ? 1080 : 1600, h = story ? 1920 : square ? 1080 : 900;
  const [regular, bold, serif, italic] = await Promise.all(['Inter-Regular.ttf', 'Inter-Bold.ttf', 'InstrumentSerif-Regular.ttf', 'InstrumentSerif-Italic.ttf'].map(f => readFile(new URL(`../assets/${f}`, import.meta.url))));
  const hasTime = stats.estimatedHours !== undefined;
  const hero = heroNumber(stats.estimatedHours ?? stats.totalSessions);
  const heroSize = hero.length >= 5 ? square ? 205 : 230 : hero.length === 4 ? square ? 250 : 280 : square ? 302 : 354;
  const title = headlineLines(stats.persona, stats);
  const titleSize = square ? 88 : 102;
  const ringSize = square ? 570 : 500;
  const ring = stats.modelSplit.length ? { type: 'img', props: { src: `data:image/svg+xml;base64,${Buffer.from(modelRing(stats.modelSplit, ringSize)).toString('base64')}`, width: ringSize, height: ringSize, style: { position: 'absolute', left: square ? -30 : 14, top: square ? 330 : 320, opacity: .7 } } } : undefined;
  const artist = stats.modelSplit[0];
  const rootStyle = { width: w, height: h, color: INK, fontFamily: 'Inter', position: 'relative', overflow: 'hidden' };
  const badges = (stats.badges ?? [stats.persona ?? (stats.selfReported ? 'Self-reported' : 'You kept showing up.')]).slice(0, 2);
  const anthem = stats.topProjects?.[0];
  const anthemBlock = anthem ? el({ flexDirection: 'column', width: story ? 920 : square ? 400 : 465 },
    el({ fontSize: story ? 13 : square ? 11 : 12, letterSpacing: 1.5, color: MUTED }, `YOUR ANTHEM / ${anthem.sessions} SESSIONS`),
    el({ fontFamily: 'Instrument Serif', fontSize: story ? 32 : square ? 25 : 29, marginTop: 6, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', width: '100%' }, anthem.name),
  ) : undefined;
  const root = story ? el(rootStyle,
    label(APP_NAME, 76, 68, { fontWeight: 700, color: INK, fontSize: 19, letterSpacing: 2 }),
    label(`${stats.year} / ON RECORD`, 800, 70, { fontSize: 15, letterSpacing: 2 }),
    at(74, 158, { fontFamily: 'Instrument Serif', fontSize: 96, width: 940, lineHeight: .92, flexDirection: 'column' }, title.map(line => el({}, line))),
    stats.eraLine ? at(80, 366, { fontSize: 17, width: 920, color: MUTED }, stats.eraLine) : label('YOUR YEAR. COUNTED, NOT COMPARED.', 80, 366, { fontSize: 13, letterSpacing: 3.5 }),
    hasTime ? at(80, 418, { flexDirection: 'column' }, el({ fontSize: 64, fontWeight: 700, letterSpacing: -3 }, compact(stats.totalSessions)), el({ fontSize: 12, letterSpacing: 3, color: MUTED }, 'SESSIONS')) : undefined,
    stats.totalTokens !== undefined ? at(700, 418, { flexDirection: 'column', alignItems: 'flex-end' }, el({ fontSize: 64, fontWeight: 700, letterSpacing: -3 }, compact(stats.totalTokens)), el({ fontSize: 12, letterSpacing: 2, color: MUTED }, stats.partialTokens ? 'TOKENS / PARTIAL' : 'TOKENS')) : undefined,
    stats.modelSplit.length ? { type: 'img', props: { src: `data:image/svg+xml;base64,${Buffer.from(modelRing(stats.modelSplit, 860)).toString('base64')}`, width: 860, height: 860, style: { position: 'absolute', left: 110, top: 490, opacity: .7 } } } : undefined,
    at(50, 752, { justifyContent: 'center', fontWeight: 700, fontSize: Math.min(350, Math.floor(1450 / hero.length)), letterSpacing: -14, lineHeight: 1, width: 980, color: '#E4FFBC', transform: 'rotate(-4deg)' }, hero),
    label(`${hasTime ? 'ESTIMATED HOURS' : 'SESSIONS'}${stats.partialHours && hasTime ? ' / PARTIAL LOGS' : ''}`, 250, 1150, { fontSize: 17, letterSpacing: 4 }),
    at(110, 1306, { width: 860, justifyContent: 'center', gap: 16 }, badges.map(badge => el({ border: '1px solid #AA8BFF', background: '#17151F', borderRadius: 50, padding: '13px 25px', fontSize: 23, color: INK }, badge))),
    stats.wildCard ? at(90, 1400, { fontFamily: 'Instrument Serif', fontStyle: 'italic', fontSize: 30, width: 900, lineHeight: 1.2 }, stats.wildCard) : undefined,
    artist ? at(80, 1530, { flexDirection: 'column' }, el({ fontSize: 13, color: MUTED, letterSpacing: 3, marginBottom: 12 }, 'YOUR TOP ARTIST'), el({ fontSize: 36, fontWeight: 700, letterSpacing: -1 }, `${artist.name} / ${artist.percent}%`)) : undefined,
    stats.longestStreak !== undefined ? at(730, 1500, { flexDirection: 'column', transform: 'rotate(-3deg)' }, el({ alignItems: 'baseline', gap: 10 }, el({ fontSize: 76, fontWeight: 700, lineHeight: 1, letterSpacing: -4 }, String(stats.longestStreak)), el({ fontFamily: 'Instrument Serif', fontSize: 36 }, 'days')), el({ fontSize: 12, letterSpacing: 3, color: MUTED, marginTop: 13 }, 'LONGEST STREAK')) : undefined,
    stats.category && GENRE_NAMES[stats.category] ? label(`GENRE / ${GENRE_NAMES[stats.category]}`, 80, 1625, { fontSize: 13, letterSpacing: 1.5 }) : undefined,
    anthemBlock ? at(80, 1660, {}, anthemBlock) : undefined,
    stats.topMonth ? label(`${stats.topMonth} / MOST PLAYED MONTH`, 650, 1787, { fontSize: 11, letterSpacing: 1.5 }) : undefined,
    at(80, 1785, { flexDirection: 'column', color: INK }, el({ fontSize: 26, fontWeight: 700 }, `made by ${BRAND_NAME}`), el({ fontSize: 19, marginTop: 5, color: MUTED }, BRAND_URL), el({ fontSize: 23, marginTop: 22 }, `get yours: npx ${APP_NAME}`)),
    stats.modelsTried ? label(`${stats.modelsTried} MODELS TRIED`, 760, 1830, { fontSize: 12, letterSpacing: 1.5 }) : undefined,
    stats.selfReported ? label('INCLUDES SELF-REPORTED TOTALS', 80, 1901, { fontSize: 9, letterSpacing: 1.5 }) : undefined,
  ) : el(rootStyle,
    ring,
    label(APP_NAME, square ? 64 : 76, 50, { fontWeight: 700, color: INK, fontSize: 17, letterSpacing: 2 }),
    label(`${stats.year} / ON RECORD`, square ? 800 : 1330, 52, { fontSize: 14, letterSpacing: 2 }),
    at(square ? 63 : 75, square ? 105 : 91, { fontFamily: 'Instrument Serif', fontSize: titleSize, width: square ? 950 : 1300, lineHeight: .88, flexDirection: 'column' }, title.map(line => el({}, line))),
    stats.eraLine ? at(square ? 66 : 80, square ? 294 : 304, { fontSize: square ? 16 : 18, width: square ? 950 : 1300, color: MUTED }, stats.eraLine) : label('YOUR YEAR. COUNTED, NOT COMPARED.', square ? 66 : 80, square ? 294 : 304, { fontSize: 12, letterSpacing: 3.5 }),
    at(square ? 20 : 23, square ? 365 : 350, { fontWeight: 700, fontSize: heroSize, letterSpacing: -22, lineHeight: 1, width: square ? 720 : 790, color: '#E4FFBC', transform: 'rotate(-4deg)' }, hero),
    label(`${hasTime ? 'ESTIMATED HOURS' : 'SESSIONS'}${stats.partialHours && hasTime ? ' / PARTIAL LOGS' : ''}`, square ? 83 : 91, square ? 680 : 700, { fontSize: square ? 14 : 16, letterSpacing: 4 }),
    at(112, square ? 838 : 740, { gap: 12, transform: 'rotate(-3deg)' }, badges.map(badge => el({ border: '1px solid #AA8BFF', background: '#17151F', borderRadius: 50, padding: '9px 20px', fontSize: 17, letterSpacing: 1, color: INK }, badge))),
    stats.wildCard ? at(square ? 66 : 112, square ? 923 : 805, { fontFamily: 'Instrument Serif', fontStyle: 'italic', fontSize: 23, color: INK, width: square ? 950 : 700, lineHeight: 1.2 }, stats.wildCard) : undefined,
    hasTime ? at(square ? 799 : 1250, square ? 312 : 258, { flexDirection: 'column', transform: 'rotate(3deg)' }, el({ fontSize: square ? 100 : 113, fontWeight: 700, lineHeight: 1, letterSpacing: -6, color: INK }, compact(stats.totalSessions)), el({ fontSize: 13, letterSpacing: 3, color: MUTED, marginTop: 12 }, 'SESSIONS')) : undefined,
    stats.totalTokens !== undefined ? at(square ? 697 : 1280, square ? 490 : 427, { flexDirection: 'column' }, el({ fontSize: square ? 82 : 88, fontWeight: 700, letterSpacing: -5, lineHeight: 1 }, compact(stats.totalTokens)), el({ fontSize: 13, letterSpacing: 3, color: MUTED, marginTop: 10 }, stats.partialTokens ? 'TOKENS / PARTIAL' : 'TOKENS'), el({ fontSize: 11, color: MUTED, marginTop: 8 }, stats.selfReported ? 'includes self-reported totals' : 'cache reads excluded')) : undefined,
    stats.longestStreak !== undefined ? at(square ? 697 : 856, square ? 650 : 491, { flexDirection: 'column', transform: 'rotate(-3deg)' }, el({ alignItems: 'baseline', gap: 10 }, el({ fontSize: square ? 76 : 90, fontWeight: 700, letterSpacing: -4, color: INK, lineHeight: 1 }, String(stats.longestStreak)), el({ fontFamily: 'Instrument Serif', fontSize: 38 }, 'days')), el({ fontSize: 13, letterSpacing: 3, color: MUTED, marginTop: 13 }, 'LONGEST STREAK')) : undefined,
    stats.topMonth ? at(square ? 598 : 1100, square ? 795 : 675, { flexDirection: 'column' }, el({ fontFamily: 'Instrument Serif', fontSize: square ? 49 : 62, lineHeight: 1 }, stats.topMonth), el({ fontSize: 12, letterSpacing: 3, color: MUTED, marginTop: 13 }, 'MOST PLAYED MONTH')) : undefined,
    artist ? at(square ? 82 : 825, square ? 984 : 315, { flexDirection: 'column' }, el({ fontSize: 12, color: MUTED, letterSpacing: 3, marginBottom: 8 }, 'YOUR TOP ARTIST'), el({ fontSize: square ? 30 : 37, fontWeight: 700, letterSpacing: -1 }, `${artist.name} / ${artist.percent}%`)) : undefined,
    stats.category && GENRE_NAMES[stats.category] ? label(`GENRE / ${GENRE_NAMES[stats.category]}`, square ? 598 : 1100, square ? 889 : 600, { fontSize: 12, letterSpacing: 1.3, maxWidth: square ? 430 : 440 }) : undefined,
    stats.selfReported ? label('INCLUDES SELF-REPORTED TOTALS', square ? 80 : 822, square ? 712 : 770, { fontSize: 10, letterSpacing: 1.5 }) : undefined,
    anthemBlock ? at(square ? 598 : 825, square ? 966 : 790, {}, anthemBlock) : undefined,
    stats.modelsTried ? label(`${stats.modelsTried} MODELS TRIED`, square ? 598 : 1100, square ? 1056 : 876, { fontSize: 10, letterSpacing: 1.5 }) : undefined,
    at(square ? 66 : 78, square ? 1056 : 876, { color: MUTED, fontSize: square ? 10 : 12, letterSpacing: 2 }, `${APP_NAME} / ${stats.year}`),
    at(square ? 838 : 1356, square ? 1029 : 813, { flexDirection: 'column', alignItems: 'flex-end', color: INK, opacity: .6 }, el({ fontSize: 17, fontWeight: 700 }, `made by ${BRAND_NAME}`), el({ fontSize: 13, marginTop: 5 }, BRAND_URL)),
  );
  let svg = await satori(root, { width: w, height: h, fonts: [{ name: 'Inter', data: regular!, weight: 400, style: 'normal' }, { name: 'Inter', data: bold!, weight: 700, style: 'normal' }, { name: 'Instrument Serif', data: serif!, weight: 400, style: 'normal' }, { name: 'Instrument Serif', data: italic!, weight: 400, style: 'italic' }] });
  svg = svg.replace(/(<svg\b[^>]*>)/, `$1${backdrop(w, h)}`);
  const png = new Resvg(svg, { font: { loadSystemFonts: false } }).render().asPng();
  // An indexed PNG keeps all three full-resolution cards within the 600 KiB publish budget.
  return sharp(png).png({ palette: true, quality: 90, dither: .25, compressionLevel: 9, effort: 10 }).toBuffer();
}
