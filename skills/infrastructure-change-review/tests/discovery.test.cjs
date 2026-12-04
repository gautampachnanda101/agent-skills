const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const test = require('node:test');
const script = path.resolve(__dirname, '../scripts/discover-iac.mjs');

test('discovers mixed roots and version evidence without reading configuration contents', async t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'iac-discovery-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  for (const name of [
    'infra/network/main.tf', 'infra/network/.terraform-version',
    'infra/app/main.tf.json', 'infra/app/.opentofu-version',
    'charts/service/Chart.yaml', 'charts/service/Chart.lock',
    'deploy/overlay/kustomization.yaml', 'infra/cloud/Pulumi.yaml',
    'infra/azure/main.bicep', '.tool-versions', '.github/workflows/deploy.yml',
    'node_modules/example/main.tf', '.terraform/modules/example/main.tf',
    'infra/network/terraform.tfstate',
  ]) {
    const file = path.join(dir, name);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, 'fixture-secret-must-not-be-emitted');
  }
  fs.symlinkSync(path.join(dir, 'infra'), path.join(dir, 'linked-infra'));
  const { discover } = await import(script);
  const result = discover(dir);
  assert.equal(result.status, 'candidates-found');
  assert.equal(result.candidates.length, 6);
  assert.ok(result.candidates.some(item => item.root === 'infra/app' && item.engine === 'terraform-or-opentofu'));
  assert.ok(result.candidates.every(item => item.version === 'unresolved'));
  assert.ok(result.versionSources.includes('infra/app/.opentofu-version'));
  assert.ok(result.versionSources.includes('infra/network/.terraform-version'));
  assert.deepEqual(result.pipelineSources, ['.github/workflows/deploy.yml']);
  assert.equal(result.omitted.length, 3);
  assert.doesNotMatch(JSON.stringify(result), /fixture-secret|terraform\.tfstate/);
});

test('empty scope is not a validation pass and invalid inputs fail explicitly', async t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'iac-empty-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const { discover } = await import(script);
  assert.equal(discover(dir).status, 'no-recognized-candidates');
  const run = args => spawnSync(process.execPath, [script, ...args], { encoding: 'utf8' });
  assert.equal(run([dir]).status, 0);
  assert.equal(run([]).status, 2);
  assert.equal(run([path.join(dir, 'missing')]).status, 2);
  const file = path.join(dir, 'file');
  fs.writeFileSync(file, '');
  assert.equal(run([file]).status, 2);
});
