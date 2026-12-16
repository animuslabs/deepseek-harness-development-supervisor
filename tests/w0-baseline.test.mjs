import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { summarize } from '../probes/w0-baseline.mjs';

const run = source => {
  const dir = mkdtempSync(join(tmpdir(), 'supervisor-w0-test-'));
  try {
    const file = join(dir, 'fixture.test.mjs');
    writeFileSync(file, 'import test from "node:test"; ' + source);
    const env = { ...process.env };
    delete env.NODE_TEST_CONTEXT;
    return spawnSync(process.execPath, ['--test', '--test-reporter=tap', file], {
      env, encoding: 'utf8', timeout: 5000,
    });
  } finally { rmSync(dir, { recursive: true, force: true }); }
};

test('W0 gate accepts an executed passing test', () => {
  const report = summarize(run('test("required suite", () => {});'));
  assert.equal(report.result, 'pass');
  assert.equal(report.pass, 1);
  assert.equal(summarize(run('test("required suite", () => {});'), 2).result, 'incomplete');
});

test('W0 gate rejects a genuinely skipped test despite exit zero', () => {
  const child = run('test.skip("required suite", () => {});');
  assert.equal(child.status, 0);
  const report = summarize(child);
  assert.equal(report.result, 'incomplete');
  assert.equal(report.skipped, 1);
});

test('W0 gate rejects zero counters, truncated output, or a failed subprocess', () => {
  assert.equal(summarize({ stdout: '', status: 0 }).result, 'incomplete');
  assert.equal(summarize({ stdout: '# tests 0\n# pass 0\n# fail 0\n# cancelled 0\n# skipped 0\n# todo 0', status: 0 }).result, 'incomplete');
  assert.notEqual(summarize(run('test("required suite", () => { throw Error("failed"); });')).exitCode, 0);
  assert.equal(summarize(run('test("required suite", () => { throw Error("failed"); });')).result, 'incomplete');
});
