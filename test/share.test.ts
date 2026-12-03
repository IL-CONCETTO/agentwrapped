import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { runInNewContext } from 'node:vm';
import sharp from 'sharp';
import { renderCard, renderCards } from '../src/card.js';
import { computeStats } from '../src/stats.js';
import { importSessions } from '../src/parsers/manual.js';
import { MAX_BODY_BYTES, validPayload } from '../src/schema.js';
import { publishedPage } from '../worker/pages.js';

test('square streak ink is fully outside the ring and story month has its own footer column', async () => {
  const stats = computeStats(await importSessions('test/fixtures/demo.json'), 2026, true);
  for (const format of ['square', 'story'] as const) {
    const omitted = format === 'square' ? { ...stats, longestStreak: undefined } : { ...stats, topMonth: undefined };
    const [withStat, withoutStat] = await Promise.all([renderCard(stats, format), renderCard(omitted, format)]);
    const width = 1080, height = format === 'square' ? 1080 : 1920;
    const [actual, baseline] = await Promise.all([withStat, withoutStat].map(png => sharp(png).removeAlpha().raw().toBuffer()));
    let changed = 0;
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 3;
      // Quantization can change background shades slightly; isolate newly added text ink.
      if (![0, 1, 2].every(c => actual[i + c]! > baseline[i + c]! + 72)) continue;
      changed++;
      if (format === 'square') {
        // Actual rendered ring: center (255,615), outer radius 274; leave 20px clearance.
        assert.ok(Math.hypot(x - 255, y - 615) > 294, `streak overlaps ring at ${x},${y}`);
      } else {
        assert.ok(x > 600 && y > 1760, `month crowds the brand column at ${x},${y}`);
      }
    }
    assert.ok(changed > 100, `${format}: must measure visible text, not an empty card`);
  }
});

test('one or two story pills stay level and centered over the lower ring arc', async () => {
  const base = computeStats(await importSessions('test/fixtures/demo.json'), 2026, true);
  const baseline = await sharp(await renderCard({ ...base, badges: [] }, 'story')).removeAlpha().raw().toBuffer();
  for (const badges of [['Night owl'], ['Context Switcher', 'Marathoner']]) {
    const pixels = await sharp(await renderCard({ ...base, badges }, 'story')).removeAlpha().raw().toBuffer();
    const ink: [number, number][] = [];
    for (let y = 1200; y < 1390; y++) for (let x = 0; x < 1080; x++) {
      const i = (y * 1080 + x) * 3;
      if ([0, 1, 2].every(c => pixels[i + c]! > baseline[i + c]! + 72)) ink.push([x, y]);
    }
    assert.ok(ink.length > 100);
    const left = Math.min(...ink.map(([x]) => x)), right = Math.max(...ink.map(([x]) => x));
    assert.ok(Math.abs((left + right) / 2 - 540) <= 2, `${badges}: pills are not centered on the ring`);
    assert.ok(ink.every(([, y]) => y >= 1300 && y < 1375), 'pills must straddle the lower arc, clear of the punchline');
    const top = (fraction: number) => Math.min(...ink.filter(([x]) => Math.abs(x - (left + (right - left) * fraction)) < 2).map(([, y]) => y));
    assert.ok(Math.abs(top(.25) - top(.75)) <= 1, 'pill outlines must be level, not tilted');
  }
});

test('all three full-resolution formats fit four/five-digit hours, long projects and the publish budget', async () => {
  const base = computeStats(await importSessions('test/fixtures/demo.json'), 2026, true);
  for (const estimatedHours of [1234.6, 12345.6]) {
    const stats = { ...base, estimatedHours, topMonth: 'September', topProjects: [{ name: 'W'.repeat(60), sessions: 243 }], badges: ['Context Switcher', 'Marathoner'], wildCard: 'You and Claude spent 425.2 estimated hours together. It got serious.' };
    const cards = await renderCards(stats);
    const payload = { stats, cardPng: cards.wide.toString('base64'), squarePng: cards.square.toString('base64'), storyPng: cards.story.toString('base64') };
    assert.equal(validPayload(payload), true);
    assert.ok(Buffer.byteLength(JSON.stringify(payload)) < MAX_BODY_BYTES);
    for (const [size, width, height] of [['wide', 1600, 900], ['square', 1080, 1080], ['story', 1080, 1920]] as const) {
      const meta = await sharp(cards[size]).metadata();
      assert.deepEqual([meta.width, meta.height], [width, height]);
      const pixels = await sharp(cards[size]).removeAlpha().raw().toBuffer();
      let green = 0;
      for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
        const i = (y * width + x) * 3, r = pixels[i]!, g = pixels[i + 1]!, b = pixels[i + 2]!;
        if (r > 170 && g > 210 && b > 100 && g > r * 1.05 && r > b * 1.1) {
          green++;
          assert.ok(x > 7 && x < width - 8 && y > 7 && y < height - 8, `${size}: hero clips at ${x},${y}`);
        }
        // Intentional off-edge ring is allowed; no project/footer text may bleed right or bottom.
        if (x >= width - 8 || y >= height - 8) assert.ok(Math.min(r, g, b) < 180, `${size}: bright text overflows at ${x},${y}`);
      }
      assert.ok(green > 10000, `${size}: hero must remain visible`);
      // Measure new anthem ink against an otherwise identical card, not just its outer edges.
      const withoutAnthem = await sharp(await renderCard({ ...stats, topProjects: undefined }, size)).removeAlpha().raw().toBuffer();
      const [left, top, right, bottom] = size === 'wide' ? [825, 790, 1290, 860] : size === 'square' ? [598, 966, 998, 1035] : [80, 1660, 1000, 1740];
      let anthemInk = 0;
      for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
        const i = (y * width + x) * 3;
        if (![0, 1, 2].every(c => pixels[i + c]! > withoutAnthem[i + c]! + 72)) continue;
        anthemInk++;
        assert.ok(x >= left! && x < right! && y >= top! && y < bottom!, `${size}: anthem bleeds into footer/brand at ${x},${y}`);
      }
      assert.ok(anthemInk > 100, `${size}: anthem must be visible and width-clamped`);
    }
  }
});

test('CLI writes wide, square, story and JSON on every run without --square', async () => {
  const cwd = await mkdtemp(path.join(tmpdir(), 'agentwrapped-output-'));
  try {
    await promisify(execFile)(process.execPath, [path.resolve('dist/cli.js'), '--import', path.resolve('test/fixtures/demo.json'), '--no-publish'], { cwd });
    assert.deepEqual((await readdir(cwd)).sort(), ['agentwrapped-2026-square.png', 'agentwrapped-2026-story.png', 'agentwrapped-2026.json', 'agentwrapped-2026.png']);
    assert.equal(JSON.parse(await readFile(path.join(cwd, 'agentwrapped-2026.json'), 'utf8')).estimatedHours, 240);
  } finally { await rm(cwd, { recursive: true, force: true }); }
});

test('share controls follow the punchline, keep wide OG first, and encode honest X text', async () => {
  const stats = computeStats(await importSessions('test/fixtures/demo.json'), 2026);
  stats.estimatedHours = 445.6;
  stats.wildCard = '4 projects juggled in a single day.';
  const html = await publishedPage(stats, 'abcdefghij', 'https://wrapped.test').text();
  assert.ok(html.indexOf('class="share-system"') > html.indexOf('class="wildcard"'));
  assert.match(html, /class="wildcard" data-reveal style="--i:4"/);
  assert.match(html, /class="share-system" data-reveal style="--i:6"/);
  for (const suffix of ['', '-square', '-story']) assert.match(html, new RegExp(`href="/u/abcdefghij/card${suffix}\\.png" download="agentwrapped-2026${suffix}\\.png"`));
  const ogImages = [...html.matchAll(/property="og:image" content="([^"]+)"/g)].map(m => m[1]);
  assert.deepEqual(ogImages, ['https://wrapped.test/u/abcdefghij/card.png', 'https://wrapped.test/u/abcdefghij/card-square.png']);
  assert.match(html, /name="twitter:image" content="https:\/\/wrapped.test\/u\/abcdefghij\/card.png"/);
  const intent = new URL(/href="(https:\/\/twitter.com\/intent\/tweet\?[^"]+)"/.exec(html)![1]!.replaceAll('&amp;', '&'));
  assert.equal(intent.searchParams.get('text'), '446 estimated hours building with AI agents in 2026. Your raw data never leaves your laptop: https://wrapped.test/u/abcdefghij');
  assert.doesNotMatch(intent.searchParams.get('text')!, /private-|fictional|445\.6/);
  assert.equal(stats.estimatedHours, 445.6);
});

test('copy-link copies the canonical URL; failure keeps a selectable, server-rendered fallback', async () => {
  const html = await publishedPage(computeStats([], 2026), 'abcdefghij', 'https://wrapped.test').text();
  assert.match(html, /readonly value="https:\/\/wrapped.test\/u\/abcdefghij"/);
  for (const rejects of [false, true]) {
    let click: (() => Promise<void>) | undefined, copied = '', selected = false;
    const input = { value: 'https://wrapped.test/u/abcdefghij', focus() {}, select() { selected = true; } };
    const button = { hidden: true, textContent: 'Copy link', addEventListener(_name: string, fn: () => Promise<void>) { click = fn; } };
    runInNewContext(/<script[^>]*>([\s\S]*?)<\/script>/.exec(html)![1]!, {
      document: { querySelector: (s: string) => s === '#copy-link' ? button : s === '#share-url' ? input : undefined },
      matchMedia: () => ({ matches: true }),
      navigator: { clipboard: { async writeText(value: string) { if (rejects) throw new Error('denied'); copied = value; } } },
      setTimeout() {},
    });
    assert.equal(button.hidden, false);
    await click!();
    assert.equal(selected, rejects);
    assert.equal(rejects ? button.textContent : copied, rejects ? 'Select the link below' : input.value);
  }
});
