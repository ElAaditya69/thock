import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const script = fileURLToPath(new URL('../scripts/add-log.js', import.meta.url));

function setup(initial = '# log\n') {
  const file = join(mkdtempSync(join(tmpdir(), 'thock-log-')), 'BUILD_LOG.md');
  writeFileSync(file, initial);
  const run = (input) =>
    spawnSync(process.execPath, [script], {
      input, encoding: 'utf8', env: { ...process.env, THOCK_LOG: file },
    });
  return { file, run };
}

test('adds a new entry after a blank line', () => {
  const { file, run } = setup();
  const result = run('## Step 1: first\n- did it\n');
  assert.equal(result.status, 0);
  assert.match(result.stdout, /added: ## Step 1: first/);
  assert.equal(readFileSync(file, 'utf8'), '# log\n\n## Step 1: first\n- did it\n');
});

test('running the same entry twice only logs it once', () => {
  const { file, run } = setup();
  run('## Step 1: first\n- did it\n');
  const again = run('## Step 1: first\n- did it\n');
  assert.equal(again.status, 0);
  assert.match(again.stdout, /already logged/);
  assert.equal(readFileSync(file, 'utf8').match(/## Step 1: first/g).length, 1);
});

test('different headings are both added, in order', () => {
  const { file, run } = setup();
  run('## Step 1: a\n- x\n');
  run('## Step 2: b\n- y\n');
  assert.equal(readFileSync(file, 'utf8'), '# log\n\n## Step 1: a\n- x\n\n## Step 2: b\n- y\n');
});

test('an entry without a heading is refused and nothing is written', () => {
  const { file, run } = setup();
  const result = run('- just a bullet\n');
  assert.equal(result.status, 1);
  assert.match(result.stderr, /needs a line starting with/);
  assert.equal(readFileSync(file, 'utf8'), '# log\n');
});
