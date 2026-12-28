const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const test = require('node:test');

const script = path.join(__dirname, '..', 'scripts', 'verify-local.cjs');

function fixture(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'verify-local-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  fs.mkdirSync(path.join(root, 'scripts'));
  fs.mkdirSync(path.join(root, 'bin'));
  fs.copyFileSync(script, path.join(root, 'scripts', 'verify-local.cjs'));
  const trace = path.join(root, 'trace');
  for (const name of ['pre-commit', 'make']) {
    fs.writeFileSync(path.join(root, 'bin', name), `#!/bin/sh\nprintf '%s\\n' '${name} '\"$*\" >> \"$TRACE\"\nif [ '${name}' = pre-commit ] && [ \"$1\" = run ] && [ \"\${FAIL_CHECK:-}\" = 1 ]; then exit 7; fi\n`);
    fs.chmodSync(path.join(root, 'bin', name), 0o755);
  }
  fs.writeFileSync(path.join(root, 'scripts', 'check-versions.mjs'), "import fs from 'node:fs';\nfs.appendFileSync(process.env.TRACE, `versions ${process.argv.slice(2).join(' ')}\\n`);\n");
  const env = { ...process.env, PATH: `${path.join(root, 'bin')}${path.delimiter}${process.env.PATH}`, TRACE: trace };
  return { root, trace, env };
}

test('runs the CI verification steps from the repository root with the chosen base', { skip: process.platform === 'win32' }, t => {
  const { root, trace, env } = fixture(t);
  const result = spawnSync(process.execPath, [path.join(root, 'scripts', 'verify-local.cjs'), 'origin/develop'], { cwd: os.tmpdir(), env, encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(fs.readFileSync(trace, 'utf8').trim().split('\n'), [
    'pre-commit validate-config .pre-commit-config.yaml',
    'pre-commit run --all-files',
    'make skill-smoke COLOR=never',
    'versions --base origin/develop',
  ]);
  assert.match(result.stdout, /Local verification passed/);
});

test('stops and reports a failing check', { skip: process.platform === 'win32' }, t => {
  const { root, trace, env } = fixture(t);
  const result = spawnSync(process.execPath, [path.join(root, 'scripts', 'verify-local.cjs')], { env: { ...env, FAIL_CHECK: '1' }, encoding: 'utf8' });
  assert.equal(result.status, 7);
  assert.match(result.stderr, /Run pre-commit checks failed \(exit 7\)/);
  assert.deepEqual(fs.readFileSync(trace, 'utf8').trim().split('\n'), [
    'pre-commit validate-config .pre-commit-config.yaml',
    'pre-commit run --all-files',
  ]);
});

test('defaults to origin/main and reports a missing pre-commit executable', { skip: process.platform === 'win32' }, t => {
  const { root, trace, env } = fixture(t);
  const command = [path.join(root, 'scripts', 'verify-local.cjs')];
  const success = spawnSync(process.execPath, command, { env, encoding: 'utf8' });
  assert.equal(success.status, 0, success.stderr);
  assert.match(fs.readFileSync(trace, 'utf8'), /versions --base origin\/main/);

  const missing = spawnSync(process.execPath, command, { env: { ...env, PATH: path.join(root, 'empty-bin') }, encoding: 'utf8' });
  assert.equal(missing.status, 1);
  assert.match(missing.stderr, /Validate pre-commit configuration:.*ENOENT/);
});

test('rejects invalid arguments before running checks', t => {
  const { root, trace, env } = fixture(t);
  const result = spawnSync(process.execPath, [path.join(root, 'scripts', 'verify-local.cjs'), '--base'], { env, encoding: 'utf8' });
  assert.equal(result.status, 2);
  assert.match(result.stderr, /Usage:/);
  assert.equal(fs.existsSync(trace), false);
});
