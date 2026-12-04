import { readFile } from 'node:fs/promises';
import satori from 'satori';
import { Resvg } from '@resvg/resvg-js';
import sharp from 'sharp';
import { APP_NAME, BRAND_NAME, BRAND_URL } from './brand.js';
import { cardDisclosure, headlineLines, heroNumber, plural, buildArtwork, BUILD_PALETTE } from './design.js';
import { agentLogo } from './agent-logos.js';
import { modelLogo } from './model-logos.js';
import { GENRE_NAMES } from './categories.js';
import type { Stats } from './types.js';
import { modelExtremes, modelLabel } from './models.js';

const { paper: PAPER, ink: INK, orange: ORANGE } = BUILD_PALETTE;
type Style = Record<string, unknown>;
function el(style: Style, ...children: any[]): any {
  return { type: 'div', props: { style: { display: 'flex', ...style }, children: children.flat().filter(c => c !== undefined) } };
}
const at = (x: number, y: number, style: Style, ...children: any[]) => el({ position: 'absolute', left: x, top: y, ...style }, ...children);
const compact = (n: number) => Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 }).format(n);
const label = (text: string, x: number, y: number, style: Style = {}) => at(x, y, { fontSize: 14, letterSpacing: 1.5, textTransform: 'uppercase', ...style }, text);
const singleLine = { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' };
function buildMark(x: number, y: number, size: number, agent?: string): any {
  const logo = agent ? agentLogo(agent) : undefined;
  const darkLogo = /^aider(?: \(manual\))?$/i.test(agent ?? '');
  const image = (svg: string, width: number, height: number) => ({ type: 'img', props: { src: `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`, width, height } });
  return at(x, y, { width: size, height: size }, image(buildArtwork(size), size, size),
    logo ? at(size * .53, size * .46, { width: size * .57, height: size * .43, backgroundColor: darkLogo ? INK : PAPER, border: `2px solid ${darkLogo ? PAPER : INK}`, alignItems: 'center', justifyContent: 'center', transform: 'rotate(-8deg)' }, image(logo, size * .4, size * .3)) : undefined);
}
function modelValue(value: string, width: number, size: number, color: string = INK, serif = false): any {
  const logo = modelLogo(value), iconSize = size * .8, gap = size * .25;
  return el({ width, alignItems: 'center', gap, color },
    logo ? { type: 'img', props: { src: `data:image/svg+xml;base64,${Buffer.from(logo.replaceAll('currentColor', color)).toString('base64')}`, width: iconSize, height: iconSize } } : undefined,
    el({ width: width - (logo ? iconSize + gap : 0), fontFamily: serif ? 'Instrument Serif' : 'Inter', fontSize: size, fontWeight: serif ? 400 : 700, letterSpacing: serif ? 0 : -1.8, lineHeight: 1.05, ...singleLine }, value));
}
function stat(value: string, name: string, x: number, y: number, width: number, size = 46, labelSize = 16, withModelLogo = false): any {
  return at(x, y, { width, flexDirection: 'column' },
    withModelLogo ? modelValue(value, width, size) : el({ fontSize: size, fontWeight: 700, letterSpacing: -1.8, ...singleLine }, value),
    el({ fontSize: labelSize, letterSpacing: 1.5, marginTop: 8, textTransform: 'uppercase' }, name));
}
function anthem(stats: Stats, x: number, y: number, width: number, size = 28, color: string = INK): any {
  const project = stats.topProjects?.[0];
  return project ? at(x, y, { width, flexDirection: 'column', color },
    el({ fontSize: size >= 34 ? 19 : 15, letterSpacing: 1.5 }, `MAIN QUEST / ${project.sessions} ${plural(project.sessions, 'SESSION')}`),
    el({ fontFamily: 'Instrument Serif', fontSize: size, marginTop: 6, width: '100%', ...singleLine }, project.name)) : undefined;
}
function badges(stats: Stats, x: number, y: number, vertical = false): any {
  const names = (stats.badges ?? (stats.persona ? [stats.persona] : [])).slice(0, 2);
  return at(x, y, { gap: vertical ? 16 : 12, flexDirection: vertical ? 'column' : 'row', alignItems: 'flex-start' }, names.map(name =>
    el({ padding: vertical ? '12px 22px' : '10px 18px', border: `1px solid ${INK}`, fontSize: vertical ? 28 : 22, lineHeight: 1.1, color: INK }, name)));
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
  const [regular, bold, serif] = await Promise.all([
    readFile(new URL('../assets/Inter-Regular.ttf', import.meta.url)),
    readFile(new URL('../assets/Inter-Bold.ttf', import.meta.url)),
    readFile(new URL('../assets/InstrumentSerif-Regular.ttf', import.meta.url)),
  ]);
  const hasTime = stats.estimatedHours !== undefined;
  const hero = heroNumber(stats.estimatedHours ?? stats.totalSessions);
  const title = headlineLines(stats.persona, stats);
  const titleWidth = story ? 900 : square ? 740 : 850;
  const titleSize = Math.min(story ? 104 : square ? 88 : 86, titleWidth / (Math.max(...title.map(line => line.length)) * .48));
  const heroSize = Math.min(story ? 390 : square ? 290 : 320, (story ? 930 : square ? 920 : 870) / (hero.length * .58));
  const artist = stats.modelSplit[0];
  const { most, least } = modelExtremes(stats.modelUsage);
  const modelNotes = (x: number, y: number, width: number, color: string = INK, size = 15) => most.length ? at(x, y, { width, color, flexDirection: 'column', gap: 7, fontSize: size },
    el({ width: '100%', ...singleLine }, `${most.length > 1 ? 'JOINT MOST' : 'MOST'} TOKENS / ${modelLabel(most)}`),
    el({ width: '100%', ...singleLine }, least.length ? `${least.length > 1 ? 'JOINT LEAST' : 'LEAST'} TOKENS / ${modelLabel(least)}` : stats.modelUsage!.length === 1 ? 'ONE NAMED MODEL / NO LEAST-USED COMPARISON' : 'ALL NAMED MODELS TIED'),
  ) : undefined;
  const genre = stats.category ? GENRE_NAMES[stats.category] : undefined;
  const unit = hasTime ? `ESTIMATED ${plural(Math.round(stats.estimatedHours ?? 0), 'HOUR')}${stats.partialHours ? ' / PARTIAL LOGS' : ''}` : plural(stats.totalSessions, 'SESSION');
  const rootStyle = { width: w, height: h, color: INK, backgroundColor: PAPER, fontFamily: 'Inter', position: 'relative', overflow: 'hidden' };
  const header = [label('agentwrapped', story ? 80 : 60, story ? 64 : 42, { fontSize: story ? 24 : 20, fontWeight: 700, letterSpacing: -1 }), label(`${stats.year} / BUILD MODE`, story ? 775 : square ? 790 : 1290, story ? 70 : 47, { fontSize: 14 })];
  const heading = (x: number, y: number) => at(x, y, { width: titleWidth, flexDirection: 'column', fontFamily: 'Instrument Serif', fontSize: titleSize, letterSpacing: -2, lineHeight: .97 }, title.map(line => el({}, line)));
  const number = (x: number, y: number) => at(x, y, { color: PAPER, fontSize: heroSize, fontWeight: 700, letterSpacing: -heroSize * .065, lineHeight: 1.15 }, hero);
  const brand = (x: number, y: number, color: string = INK) => at(x, y, { flexDirection: 'column', color },
    el({ fontSize: story ? 28 : 23, fontWeight: 700, letterSpacing: -1 }, `made by ${BRAND_NAME}`),
    el({ fontSize: story ? 16 : 12, marginTop: 5 }, BRAND_URL));

  const root = story ? el(rootStyle, header,
    at(32, 126, { width: 1016, height: 1180, backgroundColor: ORANGE }),
    heading(80, 174), number(66, 427), label(unit, 88, 855, { fontSize: 18, letterSpacing: 2 }),
    genre ? at(84, most.length ? 910 : 920, { fontFamily: 'Instrument Serif', fontSize: most.length ? 34 : 40, width: 900, ...singleLine }, genre) : undefined,
    modelNotes(84, 966, 600, INK, 19),
    badges(stats, 84, 1035, true), buildMark(710, 987, 260, stats.agentSplit[0]?.name),
    hasTime ? stat(compact(stats.totalSessions), plural(stats.totalSessions, 'Session'), 80, 1350, 450, 56, 20) : undefined,
    stats.totalTokens !== undefined ? stat(compact(stats.totalTokens), 'Tokenmaxxing¹', 630, 1350, 370, 56, 20) : undefined,
    artist ? stat(artist.name, `Top model / ${artist.percent}%`, 80, 1480, 520, 43, 20, true) : undefined,
    stats.longestStreak !== undefined ? stat(`${stats.longestStreak} ${plural(stats.longestStreak, 'day')}`, 'Longest streak', 630, 1480, 370, 43, 20) : undefined,
    anthem(stats, 80, 1615, 520, 34),
    stats.topMonth ? stat(stats.topMonth, 'Busiest month', 630, 1610, 370, 32, 19) : undefined,
    stats.wildCard ? at(80, 1715, { fontFamily: 'Instrument Serif', fontSize: 30, lineHeight: 1.15, width: 920, maxHeight: 75, overflow: 'hidden' }, stats.wildCard) : undefined,
    at(80, 1807, { width: 920, height: 1, backgroundColor: INK }), brand(80, 1822),
    label('COUNTED, NOT COMPARED.', 630, 1830, { fontSize: 13 }),
    label(`get yours: npx ${APP_NAME}`, 80, 1880, { textTransform: 'none', fontSize: 24, letterSpacing: 0 }),
  ) : square ? el(rootStyle, header,
    at(24, 100, { width: 1032, height: 630, backgroundColor: ORANGE }),
    heading(60, 138), buildMark(872, 138, 120, stats.agentSplit[0]?.name), number(48, 285), label(unit, 70, 643, { fontSize: 15 }),
    genre ? at(70, 692, { width: 530, fontFamily: 'Instrument Serif', fontSize: 25, ...singleLine }, genre) : undefined,
    stats.topMonth ? label(`MONTH / ${stats.topMonth}`, 665, 697, { fontSize: 14 }) : undefined,
    artist ? stat(artist.name, `Top model / ${artist.percent}%`, 60, 771, 320, 40, 16, true) : undefined,
    hasTime ? stat(compact(stats.totalSessions), plural(stats.totalSessions, 'Session'), 430, 771, 170, 40) : undefined,
    stats.totalTokens !== undefined ? stat(compact(stats.totalTokens), 'Tokenmaxxing¹', 635, 771, 180, 40, 12) : undefined,
    stats.longestStreak !== undefined ? stat(`${stats.longestStreak}d`, 'Streak', 850, 771, 170, 40) : undefined,
    modelNotes(60, 861, 960), badges(stats, 60, most.length ? 920 : 891), anthem(stats, 60, most.length ? 977 : 963, 715, most.length ? 23 : 27), brand(826, 987),
  ) : el(rootStyle, header,
    at(24, 112, { width: 964, height: 625, backgroundColor: ORANGE }),
    at(988, 112, { width: 588, height: 625, backgroundColor: INK }),
    heading(70, 148), number(55, 270), label(unit, 80, 625, { fontSize: 16 }), badges(stats, 78, 673),
    label(artist ? 'YOUR GO-TO MODEL' : 'YOUR YEAR / DECODED', 1032, 155, { color: PAPER }),
    artist ? at(1032, 194, { width: 480, color: PAPER, flexDirection: 'column' },
      modelValue(artist.name, 480, 64, PAPER, true),
      el({ fontSize: 14, marginTop: 18 }, `${artist.percent}% of observed model tokens`)) : label('YOUR YEAR. YOUR WAY.', 1032, 203, { color: PAPER, fontSize: 14 }),
    modelNotes(1032, 310, 480, PAPER),
    buildMark(most.length ? 1190 : 1173, most.length ? 385 : 345, most.length ? 200 : 230, stats.agentSplit[0]?.name), anthem(stats, 1032, 610, 480, 32, PAPER),
    genre ? at(1032, 695, { width: 480, color: PAPER, fontSize: 17, ...singleLine }, genre) : undefined,
    hasTime ? stat(compact(stats.totalSessions), plural(stats.totalSessions, 'Session'), 60, 768, 230) : undefined,
    stats.totalTokens !== undefined ? stat(compact(stats.totalTokens), 'Tokenmaxxing¹', 340, 768, 250) : undefined,
    stats.longestStreak !== undefined ? stat(`${stats.longestStreak} ${plural(stats.longestStreak, 'day')}`, 'Longest streak', 660, 768, 250) : undefined,
    stats.topMonth ? stat(stats.topMonth, 'Busiest month', 1010, 775, 300, 36) : undefined,
    brand(1370, 802),
  );
  // Clarifications stay on the image, even when the card is separated from its page.
  const note = cardDisclosure(stats);
  if (note) root.props.children.push(label(note, story ? 630 : 60, story ? 1864 : square ? 1042 : 868, { width: story ? 370 : square ? 960 : 1480, fontSize: story ? 16 : 14, lineHeight: 1.2, textTransform: 'none', letterSpacing: 0 }));
  const svg = await satori(root, { width: w, height: h, fonts: [
    { name: 'Inter', data: regular, weight: 400, style: 'normal' },
    { name: 'Inter', data: bold, weight: 700, style: 'normal' },
    { name: 'Instrument Serif', data: serif, weight: 400, style: 'normal' },
  ] });
  const png = new Resvg(svg, { font: { loadSystemFonts: false } }).render().asPng();
  return sharp(png).png({ palette: true, quality: 90, dither: .25, compressionLevel: 9, effort: 10 }).toBuffer();
}
