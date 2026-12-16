import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (path) => readFileSync(new URL('../' + path, import.meta.url), 'utf8');

test('required engineering documents exist', () => {
  for (const path of ['README.md', 'AGENTS.md', 'DEVELOPMENT-PLAN.md', 'STATUS.md', 'SECURITY.md', 'docs/W0.md', 'docs/COMPATIBILITY.md', 'docs/ARCHITECTURE.md']) {
    assert.ok(read(path).trim(), path);
  }
});

test('bootstrap does not claim SDK qualification', () => {
  assert.match(read('STATUS.md'), /W0: pending/);
  assert.match(read('docs/COMPATIBILITY.md'), /Unverified/);
  assert.equal(JSON.parse(read('package.json')).private, true);
});
