import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { spawnSync } from 'node:child_process';

const root = path.resolve(import.meta.dirname, '..');
const script = path.join(root, 'scripts', 'record-agent-evidence.sh');
const refreshScript = path.join(root, 'scripts', 'refresh-release-evidence.sh');

test('interactive refresh wrapper documents vaultx and forwards options', t => {
  const result = spawnSync(refreshScript, ['--help'], { cwd: root, encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /real interactive terminal/);
  assert.match(result.stdout, /authenticator code/);
  assert.match(result.stdout, /--failed-from <where>/);

  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'refresh-evidence-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const fake = path.join(dir, 'record');
  fs.writeFileSync(fake, '#!/bin/sh\nprintf "%s\\n" "$@"\n', { mode: 0o755 });
  const forwarded = spawnSync(refreshScript, ['--runs', '3', '--case', 'threat-modeler#model'], {
    cwd: root,
    encoding: 'utf8',
    env: { ...process.env, RECORD_AGENT_EVIDENCE_BIN: fake },
  });
  assert.equal(forwarded.status, 0, forwarded.stderr);
  assert.match(forwarded.stdout, /--runs\n3/);
  assert.match(forwarded.stdout, /--case\nthreat-modeler#model/);
});

test('failed-from is forwarded to the compare runner', t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'failed-from-evidence-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const fake = path.join(dir, 'compare');
  fs.writeFileSync(fake, '#!/bin/sh\nprintf "%s\\n" "$@"\n', { mode: 0o755 });
  const result = spawnSync(script, ['--failed-from', 'latest', '--runs', '3'], {
    cwd: root,
    encoding: 'utf8',
    env: { ...process.env, COMPARE_EVAL_MODELS_BIN: fake },
  });
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /--failed-from\nlatest/);
});

test('record evidence help documents reusable modes', () => {
  const result = spawnSync(script, ['--help'], { cwd: root, encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /--model <name>/);
  assert.match(result.stdout, /--skill <name>/);
  assert.match(result.stdout, /--case <skill#eval>/);
  assert.match(result.stdout, /stale or missing recordings/i);
});

test('record evidence forwards defaults and repeatable cases', t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'record-evidence-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const fake = path.join(dir, 'compare');
  fs.writeFileSync(fake, '#!/bin/sh\nprintf "%s\\n" "$@"\n', { mode: 0o755 });
  const result = spawnSync(script, [
    '--runs', '3',
    '--parallel', '1',
    '--case', 'api-contract-author#contract',
    '--case', 'schema-modeler#model',
  ], { cwd: root, encoding: 'utf8', env: { ...process.env, COMPARE_EVAL_MODELS_BIN: fake } });
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /--model\ndeepseek-v4\.1-flash/);
  assert.match(result.stdout, /--record/);
  assert.match(result.stdout, /--case\napi-contract-author#contract/);
  assert.match(result.stdout, /--case\nschema-modeler#model/);
});

test('record evidence rejects invalid runs and unknown arguments', () => {
  const fake = '/bin/true';
  const badRuns = spawnSync(script, ['--runs', '0'], { cwd: root, encoding: 'utf8', env: { ...process.env, COMPARE_EVAL_MODELS_BIN: fake } });
  assert.equal(badRuns.status, 2);
  assert.match(badRuns.stderr, /--runs must be/);
  const unknown = spawnSync(script, ['--bogus'], { cwd: root, encoding: 'utf8', env: { ...process.env, COMPARE_EVAL_MODELS_BIN: fake } });
  assert.equal(unknown.status, 2);
  assert.match(unknown.stderr, /unknown argument/);
});
