import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { importSessions } from '../src/parsers/manual.js';
import { computeStats } from '../src/stats.js';

async function sourceFiles(dir: string): Promise<string[]> {
  const found: string[] = [];
  for (const d of await readdir(dir, { withFileTypes: true })) {
    const file = path.join(dir, d.name);
    if (d.isDirectory()) found.push(...await sourceFiles(file)); else if (d.name.endsWith('.ts')) found.push(file);
  }
  return found;
}
test('only publish.ts can use network APIs in CLI source', async () => {
  for (const file of await sourceFiles('src')) {
    if (file === path.join('src', 'publish.ts')) continue;
    const source = await readFile(file, 'utf8');
    assert.doesNotMatch(source, /(?:from\s*|import\s*\(|require\s*\()\s*['"](?:node:)?(?:http|https|http2|net|tls|dns|undici|axios)(?:['"/])|\bfetch\s*\(|new\s+(?:WebSocket|XMLHttpRequest)\b/, file);
  }
});
test('public stats contain no sessions, ids, paths or raw prompts, projects are opt-in', async () => {
  const sessions = await importSessions('test/fixtures/demo.json');
  const privateStats = JSON.stringify(computeStats(sessions, 2026));
  for (const secret of ['demo-shop', 'fake-blog', 'sample-api', 'pet-project', 'topicHint', 'start', 'end', 'events', 'models', 'import-']) assert.ok(!privateStats.includes(`"${secret}"`));
  assert.ok(!privateStats.includes('/fake/'));
  assert.ok(!privateStats.includes('demo-'));
  assert.ok(JSON.stringify(computeStats(sessions, 2026, true)).includes('demo-shop'));
});
test('non-TTY --publish never connects, even with an endpoint configured', () => {
  const result = spawnSync(process.execPath, ['dist/cli.js', '--publish', '--import', 'test/fixtures/demo.json'], { env: { ...process.env, AGENTWRAPPED_URL: 'http://127.0.0.1:1' }, input: 'yes\n', encoding: 'utf8', timeout: 30000 });
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /non-interactive runs never publish/);
});
