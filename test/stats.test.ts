import { test } from 'node:test';
import assert from 'node:assert/strict';
import { activeTime, computeStats, streak } from '../src/stats.js';
import type { Session } from '../src/types.js';
const s = (day: string, extra: Partial<Session> = {}): Session => ({ agent: 'Claude Code', id: day, start: new Date(`${day}T22:00:00`), end: new Date(`${day}T22:10:00`), activeMs: 600000, inputTokens: 100, outputTokens: 50, models: { 'claude-opus': 150 }, promptCount: 1, ...extra });
test('hours exclude gaps over fifteen minutes and dedupe timestamps', () => {
  assert.equal(activeTime(['00:00', '00:10', '00:10', '01:00', '01:15', '01:31'].map(t => new Date(`2026-01-01T${t}:00Z`))), 25 * 60000);
});
test('streak handles duplicate dates, missing days and year boundaries', () => {
  assert.equal(streak(['2026-01-01', '2026-01-02', '2026-01-02', '2026-01-04']), 2);
  assert.equal(streak(['2026-03-07', '2026-03-08', '2026-03-09']), 3);
});
test('stats: year, distinct days, month by hours, model families, projects private', () => {
  const stats = computeStats([s('2025-12-01'), s('2026-02-01', { activeMs: 3600000, project: 'SECRET' }), s('2026-01-01'), s('2026-01-02', { models: { 'gpt-5': 150 } })], 2026);
  assert.equal(stats.totalSessions, 3); assert.equal(stats.estimatedHours, 1.3);
  assert.equal(stats.longestStreak, 2); assert.equal(stats.activeDays, 3); assert.equal(stats.topMonth, 'February');
  assert.deepEqual(stats.modelSplit.map(m => [m.name, m.percent]), [['Claude', 66.7], ['GPT', 33.3]]);
  assert.equal(stats.topProjects, undefined); assert.ok(!JSON.stringify(stats).includes('SECRET'));
});
test('month tie breaks by sessions; unknown time and tokens are absent', () => {
  const stats = computeStats([s('2026-01-01', { activeMs: 0 }), s('2026-02-01', { activeMs: 0 }), s('2026-02-02', { activeMs: 0 })], 2026);
  assert.equal(stats.topMonth, 'February');
  const unknown = computeStats([s('2026-01-01', { timeKnown: false, tokensKnown: false })], 2026);
  assert.equal(unknown.estimatedHours, undefined); assert.equal(unknown.inputTokens, undefined);
});
test('synthetic manual sessions do not invent a streak, month, or persona', () => {
  const stats = computeStats([s('2026-01-01', { selfReported: true, reportedSessions: 40, reportedActiveDays: 10, timeKnown: false })], 2026);
  assert.equal(stats.totalSessions, 40); assert.equal(stats.activeDays, 10);
  assert.equal(stats.longestStreak, undefined); assert.equal(stats.topMonth, undefined); assert.equal(stats.persona, undefined);
});
test('user-controlled agent and project names cannot collide with object prototypes', () => {
  const stats = computeStats([s('2026-01-01', { agent: '__proto__', project: 'constructor' })], 2026, true);
  assert.equal(stats.agentSplit[0]!.name, '__proto__');
  assert.equal(stats.agentSplit[0]!.count, 1);
  assert.deepEqual(stats.topProjects, [{ name: 'constructor', sessions: 1 }]);
});
test('genre needs ten classified sessions, forty percent and a unique leader; other never wins', () => {
  const topics = (counts: Record<string, number>) => Object.entries(counts).flatMap(([topicHint, count]) => Array.from({ length: count }, () => s('2026-01-01', { topicHint })));
  assert.equal(computeStats(topics({ 'bug fix': 9 }), 2026).category, undefined);
  assert.equal(computeStats(topics({ 'bug fix': 4, tests: 3, docs: 3, other: 90 }), 2026).category, 'bug fix');
  assert.equal(computeStats(topics({ 'bug fix': 3, tests: 3, docs: 2, refactor: 2 }), 2026).category, undefined);
  assert.equal(computeStats(topics({ 'bug fix': 5, tests: 5 }), 2026).category, undefined);
  assert.equal(computeStats(topics({ other: 30 }), 2026).category, undefined);
});
