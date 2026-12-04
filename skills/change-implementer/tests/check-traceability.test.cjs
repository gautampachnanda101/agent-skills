const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');

const script = path.resolve(__dirname, '..', 'scripts', 'check-traceability.mjs');
const load = () => import(script);

const spec = `# CSV export

## Requirements

- R-1: Export the filtered rows as CSV.

## Acceptance criteria

- AC-1 (R-1): Given a filtered table, when I export, then the file has only those rows.
- AC-2 (R-1): Given 50,001 rows, when I export, then I see a 413 error.
`;
const plan = `| Task | Files | Reference | Check | Size |
| --- | --- | --- | --- | --- |
| 1. Endpoint | src/routes/export.js | src/routes/report.js | \`npm test\` (AC-1, AC-2) | S |
| 2. Button | src/ui/ExportButton.js | none: new | \`npm test\` (AC-1) | S |
`;
const tests = `| Criterion | Test | Level | Kind | File |
| --- | --- | --- | --- | --- |
| AC-1 | exports only filtered rows | integration | happy path | test/export.test.js |
| AC-2 | 50,001 rows answer 413 | integration | boundary | test/export.test.js |
`;

test('linked files and a change naming its step pass', async () => {
  const { checkTraceability, classify } = await load();
  assert.deepEqual([spec, plan, tests].map(classify), ['spec', 'plan', 'tests']);
  assert.deepEqual(checkTraceability({ spec, plan, tests, change: 'Add the endpoint\n\nPlan-Step: plans/export.md#1\nCovers AC-1.' }), []);
});

test('uncovered, dangling, and unplanned links fail', async () => {
  const { checkTraceability } = await load();
  const rules = input => checkTraceability(input).map(p => p.rule);
  assert.deepEqual(rules({ spec, plan: plan.replace('(AC-1, AC-2)', '(AC-1)') }), ['plan']);
  assert.deepEqual(rules({ spec, tests: tests.replace(/^\| AC-2 .*\n/m, '') }), ['tests']);
  assert.deepEqual(rules({ spec, tests: `${tests}| AC-7 | ghost | unit | happy path | x |\n` }), ['dangling']);
  assert.deepEqual(rules({ spec, plan, change: 'No trailer' }), ['change']);
  assert.deepEqual(rules({ spec, plan, change: 'Plan-Step: plans/export.md#5' }), ['change']);
  assert.deepEqual(rules({ spec, plan, change: 'Plan-Step: plans/export.md#2\nCovers AC-9' }), ['dangling']);
});

test('the command classifies files by content and reads the change', t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'traceability-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  for (const [name, text] of [['a.md', tests], ['b.md', spec], ['c.md', plan], ['msg', 'Plan-Step: c.md#1\n'], ['other.md', '# Notes\n']]) fs.writeFileSync(path.join(dir, name), text);
  const run = (...args) => spawnSync(process.execPath, [script, ...args], { cwd: dir, encoding: 'utf8' });
  const ok = run('a.md', 'b.md', 'c.md', '--change', 'msg');
  assert.equal(ok.status, 0, ok.stdout + ok.stderr);
  assert.match(ok.stdout, /Checked tests a\.md, spec b\.md, plan c\.md, and the change: 0 problem/);
  assert.equal(run('other.md').status, 2);
  assert.equal(run('b.md', 'b.md').status, 2);
  assert.equal(run().status, 2);
  assert.equal(run('b.md', '--change').status, 2);
});
