import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { comparisonLines, failedCases, knownCases, parseArgs, parseSelection, resolveResults, runPool, savedResults, summarizeRows } from '../scripts/compare-eval-models.mjs';

test('options accept repeated and comma-separated values', () => {
  const args = parseArgs(['--model', 'a,b', '--model', 'c', '--runs', '3', '--case', 'x#1,y#2', '--yes']);
  assert.deepEqual(args.models, ['a', 'b', 'c']);
  assert.equal(args.runs, 3);
  assert.deepEqual(args.cases, ['x#1', 'y#2']);
  assert.equal(args.yes, true);
  assert.equal(args.record, false);
  assert.equal(args.parallel, 1);
  assert.equal(parseArgs(['--parallel', '6']).parallel, 6);
  assert.equal(parseArgs(['--failed-from', 'latest']).failedFrom, 'latest');
  assert.equal(args.failedFrom, null);
  assert.equal(parseArgs(['--record']).record, true);
});

test('invalid options are rejected with a reason', () => {
  assert.throws(() => parseArgs(['--runs', '0']), /whole number/);
  assert.throws(() => parseArgs(['--parallel', '0']), /whole number/);
  assert.throws(() => parseArgs(['--runs', 'many']), /whole number/);
  assert.throws(() => parseArgs(['--model']), /needs a value/);
  assert.throws(() => parseArgs(['--model', '--yes']), /needs a value/);
  assert.throws(() => parseArgs(['--nope']), /unknown option/);
});

test('model selection accepts list numbers and exact names without duplicates', () => {
  const ids = ['alpha:1', 'beta', 'gamma:2'];
  assert.deepEqual(parseSelection('1, gamma:2 1', ids), ['alpha:1', 'gamma:2']);
  assert.throws(() => parseSelection('4', ids), /not in the list/);
  assert.throws(() => parseSelection('delta', ids), /not in the list/);
  assert.throws(() => parseSelection('  ', ids), /at least one/);
});

test('a run summary counts passes and keeps each distinct failure once', () => {
  const rows = [
    { passed: true, seconds: 5, failures: [] },
    { passed: false, seconds: 7, failures: ['skill x was not loaded', 'reply lacks /y/'] },
    { passed: false, seconds: 9, failures: ['skill x was not loaded'] },
  ];
  assert.deepEqual(summarizeRows(rows), {
    runs: 3, passed: 1, errored: 0, seconds: [5, 7, 9], failures: ['skill x was not loaded', 'reply lacks /y/'],
  });
  assert.deepEqual(summarizeRows([]), { runs: 0, passed: 0, errored: 0, seconds: [], failures: [] });
  const withRequestFailure = summarizeRows([
    { passed: false, seconds: 70, failures: ['model request failed: socket hang up', 'reply lacks /ready/'] },
    { passed: false, seconds: 60, failures: ['reply lacks /ready/'] },
  ]);
  assert.equal(withRequestFailure.errored, 1);
  assert.equal(withRequestFailure.passed, 0);
});

test('a pool never exceeds its limit, runs every job, and stops starting jobs on request', async () => {
  let active = 0;
  let peak = 0;
  const done = [];
  await runPool([1, 2, 3, 4, 5, 6], 2, async job => {
    active++;
    peak = Math.max(peak, active);
    await new Promise(resolve => setTimeout(resolve, 5));
    done.push(job);
    active--;
  });
  assert.equal(peak, 2);
  assert.deepEqual(done.sort(), [1, 2, 3, 4, 5, 6]);

  const started = [];
  let stop = false;
  await runPool([1, 2, 3, 4, 5], 1, async job => {
    started.push(job);
    if (job === 2) stop = true;
  }, () => stop);
  assert.deepEqual(started, [1, 2]);

  await runPool([], 3, async () => assert.fail('no jobs to run'));
});

test('failed cases are those that did not pass every run for the chosen models', () => {
  const results = {
    models: {
      a: [{ case: 's#ok', passed: 3, runs: 3 }, { case: 's#flaky', passed: 2, runs: 3 }, { case: 's#never', passed: 0, runs: 3 }],
      b: [{ case: 's#ok', passed: 0, runs: 3 }, { case: 's#flaky', passed: 3, runs: 3 }, { case: 's#empty', passed: 0, runs: 0 }],
    },
  };
  assert.deepEqual(failedCases(results, ['a']), ['s#flaky', 's#never']);
  assert.deepEqual(failedCases(results, ['b']), ['s#ok', 's#empty']);
  assert.deepEqual(failedCases(results, ['a', 'b']), ['s#flaky', 's#never', 's#ok', 's#empty']);
  assert.deepEqual(failedCases(results, ['missing']), []);
  assert.deepEqual(failedCases({}, ['a']), []);
});

test('saved results are found newest first and resolved from latest, a directory, or a file', t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'compare-results-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  for (const name of ['compare-20261208T093950', 'compare-20261208T105048']) {
    fs.mkdirSync(path.join(dir, name));
    fs.writeFileSync(path.join(dir, name, 'results.json'), '{}');
  }
  fs.mkdirSync(path.join(dir, 'compare-20261208T120000'));
  fs.mkdirSync(path.join(dir, 'ollama-qwen'));
  const newest = path.join(dir, 'compare-20261208T105048', 'results.json');
  assert.deepEqual(savedResults(dir).map(file => path.basename(path.dirname(file))), ['compare-20261208T105048', 'compare-20261208T093950']);
  assert.equal(resolveResults('latest', dir), newest);
  assert.equal(resolveResults(path.dirname(newest)), newest);
  assert.equal(resolveResults(newest), newest);
  assert.throws(() => resolveResults(path.join(dir, 'nope')), /no results file/);
  assert.throws(() => resolveResults('latest', path.join(dir, 'empty')), /no saved comparison results/);
  assert.deepEqual(savedResults(path.join(dir, 'empty')), []);
});

test('the comparison table lines up models and marks missing cases', () => {
  const lines = comparisonLines({
    'model-a': [{ case: 's#one', passed: 3, runs: 3 }, { case: 's#two', passed: 1, runs: 3 }],
    'model-b': [{ case: 's#one', passed: 0, runs: 3 }],
  });
  assert.equal(lines[0].trim().replace(/\s+/g, ' '), 'case model-a model-b');
  assert.equal(lines[1].trim().replace(/\s+/g, ' '), 's#one 3/3 0/3');
  assert.equal(lines[2].trim().replace(/\s+/g, ' '), 's#two 1/3 -');
});

test('known cases are skill#eval pairs from the repository contracts', () => {
  const known = knownCases();
  assert.ok(known.length > 0);
  assert.ok(known.every(item => /^[a-z0-9-]+#[a-z0-9-]+$/.test(item)));
  assert.ok(known.includes('skill-correction#writes-confirmed'));
});
