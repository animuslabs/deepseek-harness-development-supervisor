/**
 * W0 only: run the existing named prototype suites directly.
 * This is not a trusted worker verifier or a Harness lifecycle probe.
 */
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';

// These minimums pin the observed W0 baseline; new tests may increase them.
const suites = Object.entries({
  bootstrap: 2, controller: 7, dispatch: 5, domain: 10, execution: 6, storage: 3,
});
const fields = ['tests', 'pass', 'fail', 'cancelled', 'skipped', 'todo'];

export function summarize({ stdout, status, signal, error }, minimumTests = 1) {
  // Node's TAP reporter writes a terminal summary. Do not infer completion
  // from the wrapper exit status, or accept a partial set of counters.
  const tail = String(stdout ?? '').trimEnd().split(/\r?\n/).slice(-8);
  const counters = Object.fromEntries(tail.flatMap(line => {
    const match = /^# (tests|pass|fail|cancelled|skipped|todo) (\d+)$/.exec(line);
    return match ? [[match[1], Number(match[2])]] : [];
  }));
  const complete = fields.every(key => Number.isSafeInteger(counters[key]));
  return {
    result: !error && !signal && status === 0 && complete &&
      counters.tests >= minimumTests && counters.tests === counters.pass &&
      fields.slice(2).every(key => counters[key] === 0) ? 'pass' : 'incomplete',
    exitCode: status,
    signal: signal ?? null,
    errorCode: error?.code ?? null,
    ...counters,
  };
}

function main() {
  const root = fileURLToPath(new URL('../', import.meta.url));
  const results = suites.map(([name, minimumTests]) => {
    const file = 'tests/' + name + '.test.mjs';
    const result = spawnSync(process.execPath, ['--test', '--test-reporter=tap', file], {
      cwd: root, encoding: 'utf8', timeout: 30_000, maxBuffer: 2 * 1024 * 1024,
    });
    if (result.status !== 0) process.stderr.write(result.stdout ?? '');
    process.stderr.write(result.stderr ?? '');
    return { file, minimumTests, ...summarize(result, minimumTests) };
  });
  const result = results.every(suite => suite.result === 'pass') ? 'pass' : 'incomplete';
  console.log(JSON.stringify({ kind: 'w0-prototype-baseline', node: process.version, result, suites: results }, null, 2));
  if (result !== 'pass') process.exitCode = 1;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
