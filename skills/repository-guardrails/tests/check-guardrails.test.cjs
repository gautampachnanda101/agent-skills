const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const skill = path.resolve(__dirname, '..');
const script = path.join(skill, 'scripts', 'check-guardrails.mjs');
const load = () => import(script);
const fixture = name => JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'manifest', name), 'utf8'));

test('a confirmed manifest with the required policy classes passes', async () => {
  const { checkManifest } = await load();
  assert.deepEqual(checkManifest(fixture('valid.json')), []);
});

test('manifest checking rejects weakening every hard rule', async () => {
  const { checkManifest } = await load();
  const problems = checkManifest(fixture('unconfirmed.json'));
  const rules = problems.map(problem => problem.rule);
  for (const rule of ['confirmation', 'production-writes', 'review', 'remote']) assert.ok(rules.includes(rule), rule);
});

test('assistant names, templates, and targets cannot drift', async () => {
  const { ASSISTANTS, checkManifest } = await load();
  for (const [name, expected] of Object.entries(ASSISTANTS)) {
    const manifest = fixture('valid.json');
    manifest.assistants = [{ name, ...expected }];
    assert.deepEqual(checkManifest(manifest), [], name);
    manifest.assistants[0].target = '../outside.json';
    const problems = checkManifest(manifest);
    assert.ok(problems.some(problem => problem.rule === 'target'));
  }
});

test('the hook asks for edits and production writes and denies push and merge', async () => {
  const { decide } = await load();
  assert.equal(decide({ tool_name: 'Edit', tool_input: { file_path: 'src/a.js' } }).decision, 'ask');
  for (const command of [
    'terraform apply -auto-approve',
    'tofu destroy',
    'kubectl apply -f deployment.yaml',
    'helm upgrade api ./chart',
    'prisma migrate deploy',
    'azd deploy',
    'az group delete --name demo',
  ]) assert.equal(decide({ tool_input: { command } }).decision, 'ask', command);
  for (const command of ['git push origin main', 'git merge feature', 'gh pr merge 4']) {
    assert.equal(decide({ tool_input: { command } }).decision, 'deny', command);
  }
  assert.equal(decide({ tool_input: { command: 'terraform plan' } }).decision, 'allow');
  assert.equal(decide({ tool_input: { command: 'git status --short' } }).decision, 'allow');
});

test('Copilot and Cursor hook modes return their native decision shapes', () => {
  const manifest = path.join(__dirname, 'fixtures', 'manifest', 'valid.json');
  for (const host of ['copilot', 'cursor']) {
    const result = spawnSync(process.execPath, [script, '--hook', host, '--manifest', manifest], {
      input: JSON.stringify({ tool_input: { command: 'git push' } }),
      encoding: 'utf8',
    });
    assert.equal(result.status, 0, result.stderr);
    const output = JSON.parse(result.stdout);
    assert.equal(host === 'copilot'
      ? output.hookSpecificOutput.permissionDecision
      : output.permission, 'deny');
  }
});

test('the CLI validates the generated manifest and installed permission file', () => {
  const root = path.join(__dirname, 'fixtures', 'installed');
  const result = spawnSync(process.execPath, [
    script,
    '.github/guardrails/manifest.json',
    '--root',
    root,
  ], { cwd: root, encoding: 'utf8' });
  assert.equal(result.status, 0, result.stdout);
  assert.match(result.stdout, /0 problem\(s\)/);
});

test('bad usage exits 2', () => {
  const result = spawnSync(process.execPath, [script], { encoding: 'utf8' });
  assert.equal(result.status, 2);
  assert.match(result.stderr, /Usage:/);
});
