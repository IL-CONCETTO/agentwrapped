import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { categorize } from '../src/categories.js';

test('topic fixtures match opening intent, never substrings or injected wrapper text', async () => {
  const fixtures: [string, string | null][] = JSON.parse(await readFile('test/fixtures/topics.json', 'utf8'));
  for (const [prompt, category] of fixtures) assert.equal(categorize(prompt) ?? null, category, prompt);
  assert.equal(categorize('Build a dashboard.\n' + 'error fix bug crash '.repeat(200)), 'new feature');
});
