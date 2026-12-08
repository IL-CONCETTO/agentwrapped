import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { SERIF_FONT } from '../src/font.js';
import { runInNewContext } from 'node:vm';
import { Resvg } from '@resvg/resvg-js';
import { cardDisclosure, estimatedTime, heroStat, modelRing, BUILD_PALETTE } from '../src/design.js';
import { AGENT_LOGOS, agentLogo } from '../src/agent-logos.js';
import { modelLogo } from '../src/model-logos.js';
import { publishedPage, landingPage } from '../src/pages.js';
import { computeStats } from '../src/stats.js';
import { importSessions } from '../src/parsers/manual.js';

test('inline web font is the bundled WOFF2 without any prefix or corruption', async () => {
  const font = Buffer.from(SERIF_FONT, 'base64');
  assert.equal(font.subarray(0, 4).toString(), 'wOF2');
  assert.deepEqual(font, await readFile('assets/InstrumentSerif-Latin.woff2'));
});
test('card disclosures distinguish parsed and self-reported token totals', () => {
  assert.equal(cardDisclosure({ totalTokens: 500, selfReported: false }), '¹ Cache reads excluded.');
  assert.equal(cardDisclosure({ totalTokens: 500, selfReported: true }), '¹ Cache inclusion not verified. Includes self-reported totals.');
  assert.equal(cardDisclosure({ selfReported: true }), 'Includes self-reported totals.');
  assert.equal(cardDisclosure({ selfReported: false }), '');
});
test('all agent marks are local, renderable and map only to their actual sources', () => {
  assert.equal(agentLogo('Codex (manual)'), AGENT_LOGOS.Codex);
  assert.equal(agentLogo('Codex CLI'), AGENT_LOGOS.Codex);
  assert.equal(agentLogo('unknown agent'), undefined);
  assert.equal(modelLogo('Other'), undefined);
  assert.equal(modelLogo('Codex CLI'), undefined, 'Model-family marks must not imply a coding client');
  const modelMarks = ['Claude', 'GPT', 'Gemini'].map(name => [name, modelLogo(name)!] as const);
  for (const [name, svg] of [...Object.entries(AGENT_LOGOS), ...modelMarks]) {
    assert.doesNotMatch(svg, /<script|<foreignObject|url\(|(?:href|src)=/);
    const pixels = new Resvg(svg, { fitTo: { mode: 'width', value: 64 }, font: { loadSystemFonts: false } }).render().pixels;
    assert.ok(pixels.some((v, i) => i % 4 === 3 && v > 128), `${name} must not be blank`);
  }
});
test('build palette keeps small sleeve labels and large hero numbers legible', () => {
  const luminance = (hex: string) => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4)
    .reduce((sum, v, i) => sum + v * [.2126, .7152, .0722][i]!, 0);
  const contrast = (a: string, b: string) => (Math.max(luminance(a), luminance(b)) + .05) / (Math.min(luminance(a), luminance(b)) + .05);
  assert.ok(contrast(BUILD_PALETTE.paper, BUILD_PALETTE.orange) >= 3, 'Large hero type');
  assert.ok(contrast(BUILD_PALETTE.ink, BUILD_PALETTE.orange) >= 4.5, 'Small sleeve labels');
  assert.ok(contrast(BUILD_PALETTE.ink, BUILD_PALETTE.paper) >= 4.5, 'Body copy');
});
test('model-family marks rasterize in the light ink used on dark cards', () => {
  for (const family of ['Claude', 'GPT', 'Gemini']) {
    const svg = modelLogo(family)!.replaceAll('currentColor', BUILD_PALETTE.paper);
    const pixels = new Resvg(svg, { fitTo: { mode: 'width', value: 64 } }).render().pixels;
    const opaque = pixels.findIndex((value, index) => index % 4 === 3 && value === 255);
    assert.ok(opaque >= 3, `${family} has a solid visible mark`);
    assert.deepEqual([...pixels.slice(opaque - 3, opaque)], [238, 234, 221], `${family} must not default to black on dark cards`);
  }
});
test('rasterized model ring actually dedicates 58.6% of its circumference to Claude', () => {
  const rendered = new Resvg(modelRing([{ name: 'Claude', percent: 58.6, count: 586 }, { name: 'GPT', percent: 30, count: 300 }, { name: 'Gemini', percent: 11.4, count: 114 }], 400)).render();
  const pixels = rendered.pixels; let violet = 0, colored = 0;
  for (let degrees = 0; degrees < 3600; degrees++) {
    const angle = degrees / 10 * Math.PI / 180;
    const x = Math.round(200 + 192 * Math.cos(angle)), y = Math.round(200 + 192 * Math.sin(angle));
    const i = (y * 400 + x) * 4;
    const [r, g, b, a] = pixels.slice(i, i + 4);
    if (a! > 20) { colored++; if (b! > r! * 1.25 && b! > g! * 1.5) violet++; }
  }
  const percent = violet / colored * 100;
  assert.ok(Math.abs(percent - 58.6) < 1, `Rasterized violet arc was ${percent.toFixed(2)}%`);
});
test('counter clamps an earlier animation-frame timestamp to zero and reaches the final value', async () => {
  const html = await publishedPage({ year: 2026, totalSessions: 1, estimatedHours: 240, modelSplit: [], agentSplit: [], categories: {}, funLines: [], selfReported: false, partialHours: false, partialTokens: false }, 'abcdefghij', 'https://example.test').text();
  const queue: ((now: number) => void)[] = [];
  const classes = { add() {}, remove() {} };
  let removed = false;
  const counter = { textContent: '', className: '', setAttribute() {}, remove() { removed = true; } };
  const hero = { dataset: { number: '240' }, classList: classes, append() {} };
  runInNewContext(/<script[^>]*>([\s\S]*?)<\/script>/.exec(html)![1]!, {
    document: { documentElement: { classList: classes }, querySelector: (selector: string) => selector === '[data-number]' ? hero : undefined, createElement: () => counter },
    matchMedia: () => ({ matches: false }), performance: { now: () => 1005 }, requestAnimationFrame: (callback: (now: number) => void) => queue.push(callback),
  });
  queue.shift()!(1000);
  assert.equal(counter.textContent, '0');
  queue.shift()!(1605);
  assert.equal(counter.textContent, '210');
  queue.shift()!(2205);
  assert.equal(counter.textContent, '240');
  assert.equal(removed, true);
});
test('pages keep final stats server-rendered, animations optional, inline assets bounded', async () => {
  const stats = computeStats(await importSessions('test/fixtures/demo.json'), 2026);
  const response = publishedPage(stats, 'abcdefghij', 'https://wrapped.test');
  const html = await response.text();
  assert.match(html, /data-number="19"><span class="final">19<\/span>/);
  assert.match(html, /prefers-reduced-motion:reduce/); assert.match(html, /1200/); assert.match(html, /150ms/);
  assert.match(response.headers.get('content-security-policy')!, /script-src 'nonce-/);
  assert.ok(Buffer.byteLength(html) < 64000, `Page is ${Buffer.byteLength(html)} bytes`);
  const landing = await landingPage('https://wrapped.test').text();
  assert.ok(Buffer.byteLength(landing) < 80000, `Landing page is ${Buffer.byteLength(landing)} bytes`);
  assert.doesNotMatch(html, /<script[^>]+src=|https:\/\/fonts\./);
});
test('landing footer link points at the public npm page, not the private repo', async () => {
  const html = await landingPage('https://wrapped.test').text();
  assert.match(html, /<a class="download" href="https:\/\/www\.npmjs\.com\/package\/agentwrapped-cli">Source &amp; privacy details/);
  assert.doesNotMatch(html, /github\.com/);
});
test('a one-session report uses singular counts in the hero, streak and tracklist', async () => {
  const stats = { ...computeStats([], 2026), totalSessions: 1, longestStreak: 1, topProjects: [{ name: 'one-project', sessions: 1 }] };
  const html = await publishedPage(stats, 'abcdefghij', 'https://wrapped.test').text();
  assert.match(html, /1 <em>day<\/em>/);
  assert.match(html, />1 session<\/span>/);
  assert.match(html, /class="label">SESSION<\/div>/);
  assert.doesNotMatch(html, /1 sessions|1 <em>days/);
});
test('headline figure switches from hours to minutes to sessions', () => {
  assert.deepEqual(heroStat({ estimatedHours: 445.6, totalSessions: 9 }), { value: 446, unit: 'hour' });
  assert.deepEqual(heroStat({ estimatedHours: 1, totalSessions: 9 }), { value: 1, unit: 'hour' });
  assert.deepEqual(heroStat({ estimatedHours: 0.9, totalSessions: 9 }), { value: 54, unit: 'minute' });
  assert.deepEqual(heroStat({ estimatedHours: 0, totalSessions: 9 }), { value: 9, unit: 'session' });
  assert.deepEqual(heroStat({ totalSessions: 9 }), { value: 9, unit: 'session' });
  assert.equal(estimatedTime(1.3), '1.3 estimated hours');
  assert.equal(estimatedTime(1), '1 estimated hour');
  assert.equal(estimatedTime(0.4), '24 estimated minutes');
  assert.equal(estimatedTime(0), undefined);
});
