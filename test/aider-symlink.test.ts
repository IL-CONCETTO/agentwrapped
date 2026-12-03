import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, symlink, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { aiderParser } from '../src/parsers/aider.js';

test('Aider ancestor discovery ignores a history symlink outside the checkout', { skip: process.platform === 'win32' }, async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'aw-symlink-'));
  try {
    const checkout = path.join(root, 'checkout');
    await mkdir(checkout);
    await writeFile(path.join(root, 'private.md'), '# aider chat started at 2026-01-01 12:00:00\n#### private\n');
    await symlink(path.join(root, 'private.md'), path.join(checkout, '.aider.chat.history.md'));
    assert.equal(await aiderParser([], checkout).detect(), false);
  } finally { await rm(root, { recursive: true, force: true }); }
});
