import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeStats } from '../src/stats.js';
import { enrichStory, hasComeback, yearEras, type StorySession } from '../src/story.js';
import { headlineLines, HEADLINES, heroNumber } from '../src/design.js';
import { GENRE_NAMES } from '../src/categories.js';
import { validStats } from '../src/schema.js';
import { publishedPage } from '../worker/pages.js';
import type { Session, Stats } from '../src/types.js';

const HOUR = 3600000;
const base = (): Stats => ({ year: 2026, totalSessions: 1, modelSplit: [], agentSplit: [], categories: {}, funLines: [], selfReported: false, partialHours: false, partialTokens: false });
const fact = (overrides: Partial<StorySession> = {}): StorySession => ({ month: 0, days: ['2026-01-01'], models: {}, ...overrides });
function story(facts: StorySession[], stats = base()): Stats { enrichStory(stats, facts); return stats; }
function session(project: string): Session { return { agent: 'fixture', id: project, start: new Date('2026-01-01T12:00:00'), end: new Date('2026-01-01T12:10:00'), activeMs: 600000, inputTokens: 0, outputTokens: 0, promptCount: 1, models: {}, project }; }

test('each earned genre has its exact personality name', () => {
  assert.deepEqual(Object.values(GENRE_NAMES), ['Bug Hunt', 'The Great Cleanup', 'Greenfield Season', 'Trust Issues', 'The Paperwork Era', 'Pipeline Whisperer', 'Pixel Pusher']);
});
test('badge thresholds use measured values, strict boundaries and most-distinctive priority', () => {
  assert.equal(story([fact({ duration: 4 * HOUR })]).badges, undefined);
  assert.deepEqual(story([fact({ duration: 4 * HOUR + 1 })]).badges, ['Marathoner']);
  assert.equal(story([fact({ models: { Claude: 90, GPT: 10 } })]).badges, undefined);
  assert.deepEqual(story([fact({ models: { Claude: 9001, GPT: 999 } })]).badges, ['Loyalist']);
  assert.deepEqual(story(Array.from({ length: 5 }, () => fact({ duration: 19 * 60000 }))).badges, ['Sprinter']);
  assert.equal(story(Array.from({ length: 5 }, () => fact({ duration: 20 * 60000 }))).badges, undefined);
  assert.equal(story(Array.from({ length: 10 }, () => fact())).badges, undefined);
  const many = Array.from({ length: 4 }, (_, i) => fact({ project: `secret-${i}`, duration: 5 * HOUR, models: { Claude: 99, GPT: 1 } }));
  assert.deepEqual(story(many, { ...base(), persona: 'Night owl' }).badges, ['Context Switcher', 'Marathoner']);
  assert.equal(story(many.slice(0, 3)).badges?.includes('Context Switcher'), false);
});
test('Comeback Kid requires a thirty-day gap followed by seven consecutive active days', () => {
  const dates = ['2026-01-01', ...Array.from({ length: 7 }, (_, i) => `2026-02-${String(i + 1).padStart(2, '0')}`)];
  assert.equal(hasComeback(dates), true);
  assert.equal(hasComeback(dates.slice(0, -1)), false);
  assert.equal(hasComeback(dates.slice(1)), false);
  assert.equal(hasComeback(['2026-01-10', ...dates.slice(1)]), false);
  assert.equal(hasComeback([...dates.slice(0, 4), '2026-02-05', '2026-02-06', '2026-02-07', '2026-02-08']), false);
  assert.deepEqual(story(dates.map(day => fact({ days: [day] }))).badges, ['Comeback Kid']);
});
test('wildcard picks the strongest supported observation and never allocates hours by token share', () => {
  assert.equal(story([fact()]).wildCard, undefined);
  assert.equal(story([fact({ duration: 5 * HOUR })]).wildCard, undefined, 'a disconnected active total cannot claim hours straight');
  assert.match(story([fact({ duration: 5 * HOUR, continuousMs: 5 * HOUR })]).wildCard!, /5 estimated hours straight/);
  assert.equal(story([fact({ duration: 25 * HOUR, models: { Claude: 99, GPT: 1 } })]).wildCard, undefined);
  assert.match(story([fact({ duration: 25 * HOUR, models: { Claude: 100 } })]).wildCard!, /Claude spent 25 estimated hours together/);
  const projects = Array.from({ length: 4 }, (_, i) => fact({ project: `secret-${i}`, duration: HOUR, models: { Claude: 1 } }));
  assert.equal(story(projects).wildCard, '4 projects juggled in a single day.');
  assert.equal(story(projects.map(f => ({ ...f, duration: 10 * HOUR }))).wildCard, 'You and Claude spent 40 estimated hours together. It got serious.');
  assert.match(story(Array.from({ length: 10 }, () => fact()), { ...base(), dayOfWeek: [0, 4, 1, 1, 1, 1, 2] }).wildCard!, /Mondays are yours. 40% of sessions started that day/);
});
test('eras hide single month or one theme, split gaps and preserve chronology', () => {
  const month = (month: number, category = 'bug fix') => Array.from({ length: 10 }, () => fact({ month, category }));
  assert.deepEqual(yearEras(month(1)), []);
  assert.deepEqual(yearEras([...month(0), ...month(1), ...month(2)]), []);
  assert.deepEqual(yearEras([...month(0), ...month(3)]), [], 'a gap alone is not a new distinct era');
  const eras = yearEras([...month(0), ...month(1), ...month(3), ...month(4, 'new feature')]);
  assert.deepEqual(eras.map(e => [e.startMonth, e.endMonth, e.theme]), [[0, 1, 'bug fix'], [3, 3, 'bug fix'], [4, 4, 'new feature']]);
  const models = yearEras([fact({ month: 0, models: { Claude: 5 } }), fact({ month: 1, models: { GPT: 5 } })]);
  assert.deepEqual(models.map(e => e.theme), ['Claude', 'GPT']);
  const many = yearEras(Array.from({ length: 12 }, (_, i) => month(i, i % 2 ? 'docs' : 'tests')).flat());
  assert.equal(many.length, 3); assert.equal(new Set(many.map(e => e.theme)).size, 2);
  assert.ok(many.every((e, i) => !i || e.startMonth > many[i - 1]!.endMonth));
});
test('headlines have multiple variants per persona, deterministic hashes and no invented comparisons', () => {
  for (const persona of Object.keys(HEADLINES)) {
    const variants = Array.from({ length: 40 }, (_, totalSessions) => headlineLines(persona, { ...base(), totalSessions }).join(' '));
    assert.ok(new Set(variants).size >= 2, persona);
    assert.deepEqual(headlineLines(persona, base()), headlineLines(persona, JSON.parse(JSON.stringify(base()))));
    assert.doesNotMatch(variants.join(' '), /percentile|more than|2am commits/);
  }
});
test('projects remain opt-in, top five sort by sessions, and unknown families never inflate models tried', () => {
  const sessions = ['a', 'a', 'b', 'c', 'd', 'e', 'f'].map(session);
  assert.equal(computeStats(sessions, 2026).topProjects, undefined);
  assert.deepEqual(computeStats(sessions, 2026, true).topProjects?.map(p => p.name), ['a', 'b', 'c', 'd', 'e']);
  assert.equal(story([fact({ models: { Claude: 10, Other: 10 } })]).modelsTried, undefined);
  assert.equal(story([fact({ models: { Claude: 10, GPT: 10 } })]).modelsTried, 2);
  assert.doesNotMatch(JSON.stringify(story([fact({ project: 'secret-project' })])), /secret-project/);
});
test('model discovery uses named observations, while zero-token alternatives never invent model hours', () => {
  const stats = computeStats([{ ...session('fixture'), activeMs: 25 * HOUR, inputTokens: 100, outputTokens: 0, models: { 'claude-sonnet': 100, 'gpt-5': 0 } }], 2026);
  assert.equal(stats.modelsTried, 2);
  assert.equal(stats.totalTokens, 100);
  assert.equal(stats.wildCard, undefined);
});
test('whole-number hero formatting does not change precise JSON; published sections follow the Wrapped flow', async () => {
  const stats = { ...base(), estimatedHours: 445.6, badges: ['Loyalist'], wildCard: '4 projects juggled in a single day.', eras: yearEras(Array.from({ length: 10 }, (_, i) => fact({ month: i % 2, category: i % 2 ? 'tests' : 'bug fix' }))), topProjects: [{ name: 'opted-in-project', sessions: 12 }], modelsTried: 2, category: 'bug fix' };
  assert.equal(heroNumber(stats.estimatedHours), '446');
  const html = await publishedPage(stats, 'abcdefghij', 'https://example.test').text();
  assert.match(html, /data-number="446"><span class="final">446<\/span>/);
  assert.equal(stats.estimatedHours, 445.6);
  assert.match(JSON.stringify(stats), /445\.6/);
  const sections = ['class="composition"', 'id="projects-title"', 'id="genre-title"', 'id="personality-title"', 'id="eras-title"', 'id="models-title"', 'class="wildcard"', 'class="share-system"'].map(s => html.indexOf(s));
  assert.ok(sections.every((n, i) => n >= 0 && (!i || n > sections[i - 1]!)));
  assert.match(html, /id="genre-title"[^>]*>Bug Hunt/); assert.doesNotMatch(html, />bug fix<|more than/);
  assert.ok(Buffer.byteLength(html) < 60000);
  assert.ok(validStats(stats));
  assert.equal(validStats({ ...stats, badges: ['Loyalist', 'Sprinter', 'Marathoner'] }), false);
  assert.equal(validStats({ ...stats, eras: [{ ...stats.eras[0], theme: 'private project' }, stats.eras[1]] }), false);
  const hidden = await publishedPage(base(), 'abcdefghij', 'https://example.test').text();
  assert.doesNotMatch(hidden, /id="eras-title"|id="projects-title"|id="personality-title"|class="wildcard"|id="genre-title"|id="models-title"/);
});
