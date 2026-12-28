const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const path = require('node:path');
const test = require('node:test');

const dir = path.resolve(__dirname, '..');
const script = path.join(dir, 'scripts', 'check-iac.mjs');
const fixtures = path.join(dir, 'tests', 'fixtures');
const run = files => spawnSync(process.execPath, [script, '--json', ...files], { encoding: 'utf8' });

test('the fixtures the skill builds on are clean, except the unencrypted database', () => {
  const clean = ['add-bucket', 'rule-limit'].flatMap(name =>
    ['main.tf', 'variables.tf', 'kms.tf', 'storage.tf'].map(file => path.join(fixtures, 'agent', name, 'base', 'infra', file)));
  assert.equal(run(clean).status, 0, run(clean).stdout);
  const db = run([path.join(fixtures, 'agent', 'replace-db', 'base', 'infra', 'db.tf')]);
  assert.equal(db.status, 1);
  assert.deepEqual(JSON.parse(db.stdout).problems.map(p => p.rule), ['unencrypted']);
});

test('the reply fixtures match the behaviour fixtures', () => {
  const fs = require('node:fs');
  const pairs = [['main.tf', 'add-bucket/base/infra/main.tf'], ['storage.tf', 'add-bucket/base/infra/storage.tf'], ['db.tf', 'replace-db/base/infra/db.tf']];
  for (const [reply, agent] of pairs) {
    assert.equal(fs.readFileSync(path.join(fixtures, 'reply', reply), 'utf8'), fs.readFileSync(path.join(fixtures, 'agent', agent), 'utf8'), reply);
  }
});
