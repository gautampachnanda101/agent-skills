const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const test = require('node:test');

const root = path.resolve(__dirname, '..');
const script = path.join(root, 'scripts', 'check-repository-instructions.mjs');
const validFile = path.join(root, 'tests', 'fixtures', 'reply', 'AGENTS.md');
const valid = fs.readFileSync(validFile, 'utf8');
const load = () => import(script);

test('evidence-backed instructions within the budget pass', async () => {
  const { checkRepositoryInstructions, estimatedTokens } = await load();
  assert.deepEqual(checkRepositoryInstructions(valid), []);
  assert.equal(estimatedTokens('1234'), 1);
});

test('vague and missing commands and verification fail', async () => {
  const { checkRepositoryInstructions } = await load();
  const rules = text => checkRepositoryInstructions(text).map(problem => problem.rule);
  const vague = valid.replace('npm test', 'run tests').replace('npm run lint', 'npm run');
  assert.ok(rules(vague).includes('tests'));
  assert.ok(rules(vague).includes('vague-command'));
  assert.ok(rules(valid.replace('## Commands\n', '## Tasks\n')).includes('commands'));
  assert.ok(rules(valid.replace('## Verification\n', '## Finish\n')).includes('verification'));
  assert.ok(rules(valid.replace('- Before handoff, run `npm test`, `npm run lint`, and `npm run build`.', '- Ship it.')).includes('verification'));
});

test('secret values, missing sensitive-data policy, and placeholders fail', async () => {
  const { checkRepositoryInstructions } = await load();
  const rules = text => checkRepositoryInstructions(text).map(problem => problem.rule);
  const fakeCredential = `api_key = ${'abc123'.repeat(3)}`;
  assert.ok(rules(`${valid}\n${fakeCredential}\n`).includes('secrets'));
  assert.ok(rules(valid.replace(/Sensitive data[^.]*\./i, '')).includes('sensitive-data'));
  assert.ok(rules(`${valid}\nTODO: add more rules.\n`).includes('placeholder'));
});

test('contradictory rules fail', async () => {
  const { checkRepositoryInstructions } = await load();
  const rules = text => checkRepositoryInstructions(text).map(problem => problem.rule);
  assert.ok(rules(`${valid}\nNever run tests on this project.\n`).includes('contradiction'));
  assert.ok(rules(`${valid}\nDo not run lint in this project.\n`).includes('contradiction'));
  assert.deepEqual(rules(`${valid}\nNever edit generated files.\n`), []);
  assert.ok(rules(`${valid}\nNever edit generated files.\nEdit generated files before every change.\n`).includes('contradiction'));
});

test('line and token limits fail', async () => {
  const { checkRepositoryInstructions } = await load();
  const rules = text => checkRepositoryInstructions(text).map(problem => problem.rule);
  assert.ok(rules(`${valid}\n${Array.from({ length: 120 }, () => 'extra').join('\n')}`).includes('size'));
  assert.ok(rules(`${valid}\n${'x'.repeat(16_001)}`).includes('size'));
});

test('the command reports machine-readable failures and bad usage', () => {
  const bad = spawnSync(process.execPath, [script, '--json', validFile], { encoding: 'utf8' });
  assert.equal(bad.status, 0);
  assert.deepEqual(JSON.parse(bad.stdout).problems, []);
  assert.equal(spawnSync(process.execPath, [script], { encoding: 'utf8' }).status, 2);
  assert.equal(spawnSync(process.execPath, [script, 'missing.md'], { encoding: 'utf8' }).status, 2);
});
