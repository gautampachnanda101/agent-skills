const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');

const script = path.resolve(__dirname, '..', 'scripts', 'check-step.mjs');
const load = () => import(script);

const plan = `| Task | Files | Reference | Check | Size | Depends on |
| --- | --- | --- | --- | --- | --- |
| 1. Add the export endpoint | \`src/routes/export.js\`, \`src/export/\` | \`src/routes/report.js\` | \`npm test\`: \`test/export.test.js\` (AC-1) | S | |
| 2. Add the button | \`src/ui/{ReportTable,ExportButton}.js\` | none: first button | \`npm test\` (AC-2) | 40 lines | 1 |
`;
const fileDiff = (file, added, removed = 0) => [
  `diff --git a/${file} b/${file}`, `--- a/${file}`, `+++ b/${file}`, '@@ -1 +1 @@',
  ...Array(removed).fill('-old'), ...Array(added).fill('+new'),
].join('\n');

test('a change inside its step, with a test, passes', async () => {
  const { checkStep } = await load();
  const diff = [fileDiff('src/routes/export.js', 20), fileDiff('src/export/csv.js', 30), fileDiff('test/export.test.js', 25)].join('\n');
  assert.deepEqual(checkStep(diff, plan, 1), []);
  const braces = [fileDiff('src/ui/ExportButton.js', 15), fileDiff('src/ui/ExportButton.test.js', 10)].join('\n');
  assert.deepEqual(checkStep(braces, plan, 2), []);
});

test('files outside the step, no test, a weakened test, and oversize fail', async () => {
  const { checkStep } = await load();
  const rules = (diff, step = 1) => checkStep(diff, plan, step).map(p => p.rule);
  assert.deepEqual(rules([fileDiff('src/routes/export.js', 5), fileDiff('src/db/schema.sql', 3), fileDiff('test/export.test.js', 4)].join('\n')), ['files']);
  assert.deepEqual(rules(fileDiff('src/routes/export.js', 5)), ['test']);
  assert.deepEqual(rules([fileDiff('src/routes/export.js', 5), fileDiff('test/export.test.js', 0, 12)].join('\n')), ['test']);
  assert.deepEqual(rules([fileDiff('src/export/csv.js', 140), fileDiff('test/export.test.js', 20)].join('\n')), ['size']);
  assert.deepEqual(rules([fileDiff('src/ui/ReportTable.js', 45), fileDiff('src/ui/ReportTable.test.js', 10)].join('\n'), 2), ['size']);
  assert.deepEqual(rules(fileDiff('src/routes/export.js', 5), 9), ['step']);
  assert.deepEqual(rules('', 1), ['diff']);
});

test('as a commit-msg hook, it checks the staged diff only for a Plan-Step commit', t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'check-step-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const git = (...args) => assert.equal(spawnSync('git', args, { cwd: dir }).status, 0);
  git('init', '-q');
  fs.writeFileSync(path.join(dir, 'plan.md'), plan);
  fs.mkdirSync(path.join(dir, 'src', 'routes'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'src', 'routes', 'export.js'), 'module.exports = 1;\n');
  git('add', '.');
  const message = path.join(dir, 'MSG');
  const run = text => {
    fs.writeFileSync(message, text);
    return spawnSync(process.execPath, [script, '--message', message], { cwd: dir, encoding: 'utf8' });
  };
  assert.equal(run('Tidy\n').status, 0);
  const result = run('Add the export endpoint\n\nPlan-Step: plan.md#1\n');
  assert.equal(result.status, 1);
  assert.match(result.stdout, /plan\.md is outside step 1/);
  assert.match(result.stdout, /changes no test file/);
});

test('the command exits 2 on bad usage', () => {
  assert.equal(spawnSync(process.execPath, [script], { encoding: 'utf8' }).status, 2);
  assert.equal(spawnSync(process.execPath, [script, '--plan', 'p.md', '-'], { encoding: 'utf8' }).status, 2);
});
