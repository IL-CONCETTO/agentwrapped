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
import { publishedPage } from '../src/pages.js';

/** Quantization can shift flat colors slightly; only count substantial new text/outline ink. */
const inkChanged = (a: Buffer, b: Buffer, i: number) => [0, 1, 2].reduce((sum, c) => sum + Math.abs(a[i + c]! - b[i + c]!), 0) > 180;

test('square streak and story month stay in their own footer columns', async () => {
  const stats = computeStats(await importSessions('test/fixtures/demo.json'), 2026, true);
  for (const format of ['square', 'story'] as const) {
    const omitted = format === 'square' ? { ...stats, longestStreak: undefined } : { ...stats, topMonth: undefined };
    const [actual, baseline] = await Promise.all([renderCard(stats, format), renderCard(omitted, format)].map(async png => sharp(await png).removeAlpha().raw().toBuffer()));
    const height = format === 'square' ? 1080 : 1920;
    const [left, top, right, bottom] = format === 'square' ? [850, 771, 1020, 880] : [630, 1610, 1000, 1710];
    let changed = 0;
    for (let y = 0; y < height; y++) for (let x = 0; x < 1080; x++) {
      if (!inkChanged(actual, baseline, (y * 1080 + x) * 3)) continue;
      changed++;
      assert.ok(x >= left! && x < right! && y >= top! && y < bottom!, `${format}: stat escapes its column at ${x},${y}`);
    }
    assert.ok(changed > 100, `${format}: stat must remain visible`);
  }
});

test('one or two story badges remain inside the label area, clear of artwork and footer', async () => {
  const base = computeStats(await importSessions('test/fixtures/demo.json'), 2026, true);
  const baseline = await sharp(await renderCard({ ...base, badges: [] }, 'story')).removeAlpha().raw().toBuffer();
  for (const badges of [['Night owl'], ['Context Switcher', 'Marathoner']]) {
    const pixels = await sharp(await renderCard({ ...base, badges }, 'story')).removeAlpha().raw().toBuffer();
    let changed = 0;
    // Headline variants intentionally depend on badges; isolate the lower sleeve artwork.
    for (let y = 950; y < 1310; y++) for (let x = 0; x < 1080; x++) {
      if (!inkChanged(pixels, baseline, (y * 1080 + x) * 3)) continue;
      changed++;
      assert.ok(x >= 84 && x < 650 && y >= 1035 && y < 1190, `Badge overlaps record or footer at ${x},${y}`);
    }
    assert.ok(changed > 100, 'Badges must remain visible');
  }
});

test('all full-resolution formats fit four/five-digit hours, long projects and the publish budget', async () => {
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
      // The cream hero must fit wholly within the orange sleeve, including a five-digit value.
      const [left, top, right, bottom] = size === 'wide' ? [24, 270, 988, 625] : size === 'square' ? [24, 285, 1056, 643] : [32, 427, 1048, 855];
      let heroInk = 0;
      for (let y = top!; y < bottom!; y++) for (let x = left!; x < right!; x++) {
        const i = (y * width + x) * 3;
        if (pixels[i]! > 210 && pixels[i + 1]! > 200 && pixels[i + 2]! > 180) {
          heroInk++;
          assert.ok(x > left! + 8 && x < right! - 8 && y > top! && y < bottom! - 2, `${size}: hero clips at ${x},${y}`);
        }
      }
      assert.ok(heroInk > 10000, `${size}: hero must remain visible`);
      // Isolate anthem pixels: no project text may spill into the IL Co brand or neighboring data.
      const withoutAnthem = await sharp(await renderCard({ ...stats, topProjects: undefined }, size)).removeAlpha().raw().toBuffer();
      const [ax, ay, ar, ab] = size === 'wide' ? [1032, 610, 1512, 700] : size === 'square' ? [60, 963, 775, 1040] : [80, 1615, 600, 1705];
      let anthemInk = 0;
      for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
        if (!inkChanged(pixels, withoutAnthem, (y * width + x) * 3)) continue;
        anthemInk++;
        assert.ok(x >= ax! && x < ar! && y >= ay! && y < ab!, `${size}: anthem escapes its slot at ${x},${y}`);
      }
      assert.ok(anthemInk > 100, `${size}: anthem must remain visible and width-clamped`);
    }
  }
});

test('CLI writes wide, square, story and JSON on every run without --square', async () => {
  const cwd = await mkdtemp(path.join(tmpdir(), 'agentwrapped-output-'));
  try {
    await promisify(execFile)(process.execPath, [path.resolve('dist/cli.js'), '--import', path.resolve('test/fixtures/demo.json'), '--no-publish'], { cwd });
    assert.deepEqual((await readdir(cwd)).sort(), ['agentwrapped-2026-square.png', 'agentwrapped-2026-story.png', 'agentwrapped-2026.html', 'agentwrapped-2026.json', 'agentwrapped-2026.png']);
    assert.equal(JSON.parse(await readFile(path.join(cwd, 'agentwrapped-2026.json'), 'utf8')).estimatedHours, 19.3);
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

test('under one hour the headline counts minutes, and time that rounds to nothing falls back to sessions', async () => {
  const stats = computeStats(await importSessions('test/fixtures/demo.json'), 2026);
  const page = async (estimatedHours: number) => publishedPage({ ...stats, estimatedHours }, 'abcdefghij', 'https://wrapped.test').text();
  const tweet = (html: string) => new URL(/href="(https:\/\/twitter.com\/intent\/tweet\?[^"]+)"/.exec(html)![1]!.replaceAll('&amp;', '&')).searchParams.get('text')!;

  const short = await page(0.4);
  assert.match(short, /data-number="24"><span class="final">24<\/span><\/div><div class="label">ESTIMATED MINUTES</);
  assert.match(short, /property="og:description" content="\d+ sessions, 24 estimated minutes /);
  assert.match(tweet(short), /^24 estimated minutes building/);
  assert.doesNotMatch(short, /ESTIMATED HOUR|estimated hour/);

  const hour = await page(1);
  assert.match(hour, /data-number="1"><span class="final">1<\/span><\/div><div class="label">ESTIMATED HOUR</);
  assert.match(tweet(hour), /^1 estimated hour building/);

  const none = await page(0);
  assert.match(none, new RegExp(`data-number="${stats.totalSessions}"><span class="final">${stats.totalSessions}</span></div><div class="label">SESSIONS<`));
  assert.doesNotMatch(none, /ESTIMATED|estimated (hour|minute)/);
  assert.match(tweet(none), new RegExp(`^${stats.totalSessions} sessions building`));
});

test('the local wrapped page is self-contained: cards beside it on disk, no public link, nothing remote', async () => {
  const stats = computeStats(await importSessions('test/fixtures/demo.json'), 2026);
  const { localPage } = await import('../src/pages.js');
  const html = localPage(stats);
  assert.match(html, /<meta http-equiv="content-security-policy" content="default-src 'none'; img-src 'self' data:; font-src data:; style-src 'unsafe-inline'; script-src 'nonce-[0-9a-f]{32}'; base-uri 'none'">/);
  assert.match(html, /class="card-preview" src="agentwrapped-2026\.png"/);
  for (const suffix of ['', '-square', '-story']) assert.match(html, new RegExp(`href="agentwrapped-2026${suffix}\\.png" download="agentwrapped-2026${suffix}\\.png"`));
  assert.match(html, /Nothing was uploaded\./);
  assert.doesNotMatch(html, /property="og:|twitter\.com|id="share-url"|id="copy-link"|"\/u\//);
  assert.deepEqual([...html.matchAll(/(?:src|href)="([^"]+)"/g)].map(m => m[1]).filter(u => !/^(agentwrapped-2026(-square|-story)?\.png|#|https:\/\/ilco\.ilconcetto\.org)$/.test(u!)), []);
  const published = await publishedPage(stats, 'abcdefghij', 'https://wrapped.test').text();
  const sections = (page: string) => page.slice(page.indexOf('<section class="cover">'), page.indexOf('<section class="share-system"'));
  assert.equal(sections(html), sections(published));
});

test('visible sections number consecutively and cache reads use thousands separators on both pages', async () => {
  const { localPage } = await import('../src/pages.js');
  const demo = computeStats(await importSessions('test/fixtures/demo.json'), 2026, true);
  const full: typeof demo = { ...demo, cacheReadTokens: 40407388361, category: 'bug fix', badges: ['Night Owl'], eras: [{ startMonth: 0, endMonth: 2, theme: 'Claude', kind: 'model', sessions: 12 }], modelsTried: 3, wildCard: '4 projects juggled in a single day.' };
  const sparse = { ...full, topProjects: undefined, category: undefined, eras: undefined, modelsTried: undefined, toolCalls: undefined, agentRuns: undefined, compactions: undefined, partialActivity: undefined, parallel: undefined, autonomousRun: undefined };
  const pages = async (stats: typeof demo) => [localPage(stats), await publishedPage(stats, 'abcdefghij', 'https://wrapped.test').text()];
  const numbers = (html: string) => [...html.matchAll(/class="label"[^>]*>(\d\d) \/ /g)].map(m => m[1]);
  for (const html of await pages(full)) {
    const visible = numbers(html);
    assert.deepEqual(visible, visible.map((_, index) => String(index + 1).padStart(2, '0')));
  }
  for (const html of await pages(sparse)) {
    assert.deepEqual(numbers(html), ['01', '02', '03', '04', '05']);
    assert.match(html, /03 \/ Your building personality.*04 \/ One more thing.*05 \/ The takeaway/s);
    assert.match(html, /<li>40,407,388,361 cache-read tokens \(separate\)<\/li>/);
    assert.doesNotMatch(html, /40407388361/);
  }
});
