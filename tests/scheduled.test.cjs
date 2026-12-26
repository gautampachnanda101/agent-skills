const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');

const script = path.resolve(__dirname, '..', 'scripts', 'run-scheduled-check.mjs');
const fm = text => `---\n${text}\n---\nbody\n`;

function repo({ command = 'node tools/probe.mjs', runs = '[scheduled]', severity = 'error', probe = 'console.log("all fine")', timeout = 5 } = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sched-'));
  fs.mkdirSync(path.join(root, 'tools'));
  fs.mkdirSync(path.join(root, 'harness/checks'), { recursive: true });
  fs.writeFileSync(path.join(root, 'tools/probe.mjs'), probe);
  fs.writeFileSync(path.join(root, 'harness/checks/probe.md'), fm(`name: probe\ncommand: ${command}\nseverity: ${severity}\nruns: ${runs}\ntimeout_seconds: ${timeout}`));
  return root;
}
const go = (root, check = 'probe', values = {}) => import(script).then(m => m.run({ check, root, values }));

test('a passing check reports no finding and writes only its report', async () => {
  const root = repo();
  const r = await go(root);
  assert.equal(r.code, 0);
  const report = fs.readFileSync(path.join(root, 'harness/reports/probe.md'), 'utf8');
  assert.match(report, /Exit code: 0[\s\S]*no finding[\s\S]*all fine/);
  assert.doesNotMatch(report, /20\d\d-\d\d-\d\d/);
  assert.deepEqual(fs.readdirSync(path.join(root, 'harness/reports')), ['probe.md']);
  await go(root);
  assert.equal(fs.readFileSync(path.join(root, 'harness/reports/probe.md'), 'utf8'), report);
});

test('a failing check blocks when its severity is error, and only warns otherwise', async () => {
  const probe = 'console.log("stale doc"); process.exit(3)';
  assert.equal((await go(repo({ probe }))).code, 1);
  const warn = repo({ probe, severity: 'warning' });
  assert.equal((await go(warn)).code, 0);
  assert.match(fs.readFileSync(path.join(warn, 'harness/reports/probe.md'), 'utf8'), /finding \(warning\)/);
});

test('output is cut to a fixed size', async () => {
  const root = repo({ probe: 'console.log("x".repeat(9000))' });
  await go(root);
  assert.ok(fs.readFileSync(path.join(root, 'harness/reports/probe.md'), 'utf8').length < 4400);
});

test('a check that cannot run exits 2 and writes nothing', async () => {
  for (const [root, check, message] of [
    [repo(), 'Bad Name', /not a check name/],
    [repo(), 'missing', /file not found/],
    [repo({ runs: '[in-ci]' }), 'probe', /not marked to run on a schedule/],
    [repo({ command: 'sh tools/probe.mjs' }), 'probe', /only "node <script>"/],
    [repo({ command: 'node tools/probe.mjs; ls' }), 'probe', /shell operator/],
    [repo({ command: 'node tools/probe.mjs {file}' }), 'probe', /needs --set file/],
    [repo({ probe: 'setTimeout(() => {}, 20000)', timeout: 1 }), 'probe', /could not run/],
  ]) {
    const r = await go(root, check);
    assert.equal(r.code, 2);
    assert.match(r.message, message);
    assert.equal(fs.existsSync(path.join(root, 'harness/reports')), false);
  }
});

test('values are passed to the command and must stay inside the repository', async () => {
  const root = repo({ command: 'node tools/probe.mjs {file}', probe: 'console.log("arg=" + process.argv[2])' });
  const ok = await go(root, 'probe', { file: 'docs/a.md' });
  assert.equal(ok.code, 0);
  assert.match(fs.readFileSync(path.join(root, 'harness/reports/probe.md'), 'utf8'), /arg=docs\/a.md/);
  for (const value of ['--inspect', '../outside.md', 'a b']) {
    assert.match((await go(root, 'probe', { file: value })).message, /must not contain spaces/);
  }
});

test('command line', () => {
  const root = repo();
  const ok = spawnSync('node', [script, '--root', root, 'probe'], { encoding: 'utf8' });
  assert.equal(ok.status, 0);
  assert.match(ok.stdout, /probe: no finding/);
  const withSet = repo({ command: 'node tools/probe.mjs {file}' });
  assert.equal(spawnSync('node', [script, '--root', withSet, '--set', 'file=x.md', 'probe']).status, 0);
  assert.equal(spawnSync('node', [script, '--root', root, '--set', 'oops', 'probe']).status, 2);
  assert.equal(spawnSync('node', [script, '--root', root]).status, 2);
  assert.equal(spawnSync('node', [script, '--root', root, 'probe', 'extra']).status, 2);
  assert.equal(spawnSync('node', [script, '--root', root, 'missing']).status, 2);
});
