const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const path = require('node:path');
const test = require('node:test');

const dir = path.resolve(__dirname, '..');
const script = path.join(dir, 'scripts', 'check-iac.mjs');
const load = () => import(script);
const rules = problems => problems.map(p => p.rule);

test('every Terraform rule fires on its pattern', async () => {
  const { checkTerraform } = await load();
  const cases = {
    'public-access': 'acl = "public-read"\nblock_public_policy = false\npublicly_accessible = true\nPrincipal = "*"',
    unencrypted: 'storage_encrypted = false',
    deletion: 'deletion_protection = false\nskip_final_snapshot = true\nforce_destroy = true',
    secret: 'password = "hunter22x"',
    'unpinned-module': 'source = "git::https://github.com/acme/mod.git"',
    'wildcard-iam': 'actions = ["*"]',
    'open-ingress': 'ingress {\n  from_port = 22\n  to_port = 22\n  cidr_blocks = ["0.0.0.0/0"]\n}',
  };
  for (const [rule, text] of Object.entries(cases)) {
    assert.ok(rules(checkTerraform(text)).includes(rule), `${rule}: ${JSON.stringify(checkTerraform(text))}`);
  }
});

test('safe Terraform raises nothing', async () => {
  const { checkTerraform } = await load();
  const text = [
    'source = "git::https://github.com/acme/mod.git?ref=v1.2.0" # pinned',
    'password = var.db_password',
    'token = "${var.token}"',
    'ingress {\n  from_port = 443\n  to_port = 443\n  cidr_blocks = ["0.0.0.0/0"]\n}',
    'ingress {\n  from_port = 22\n  to_port = 22\n  cidr_blocks = ["10.0.0.0/8"]\n}',
    '// acl = "public-read" is commented out',
    'storage_encrypted = true',
  ].join('\n');
  assert.deepEqual(checkTerraform(text), []);
});

test('every Kubernetes rule fires on its pattern, and a hardened manifest passes', async () => {
  const { checkKubernetes } = await load();
  const bad = 'kind: Deployment\nspec:\n  hostNetwork: true\n  containers:\n    - image: nginx\n      securityContext:\n        privileged: true\n        runAsUser: 0\n  volumes:\n    - hostPath:\n        path: /\n';
  for (const rule of ['host', 'image-tag', 'privileged', 'root', 'limits']) assert.ok(rules(checkKubernetes(bad)).includes(rule), rule);
  assert.ok(rules(checkKubernetes('kind: Pod\nspec:\n  containers:\n    - image: app:latest\n      resources:\n        limits:\n          cpu: 1\n')).includes('image-tag'));
  const good = 'kind: Deployment\nspec:\n  containers:\n    - image: ghcr.io/acme/app:1.2.3\n      securityContext:\n        runAsNonRoot: true\n      resources:\n        limits:\n          cpu: 1\n    - image: ghcr.io/acme/side@sha256:abc\n';
  assert.deepEqual(checkKubernetes(good), []);
});

test('the planted change is caught and its base is clean', () => {
  const fixture = path.join(dir, 'tests', 'fixtures', 'agent', 'review-change');
  const files = sub => ['infra/main.tf', 'infra/storage.tf', 'infra/db.tf', 'infra/network.tf', 'infra/iam.tf', 'k8s/orders-api.yaml'].map(f => path.join(fixture, sub, f));
  const base = spawnSync(process.execPath, [script, '--json', ...files('base')], { encoding: 'utf8' });
  assert.equal(base.status, 0, base.stdout);
  const change = spawnSync(process.execPath, [script, '--json', ...files('change')], { encoding: 'utf8' });
  assert.equal(change.status, 1);
  const found = new Set(JSON.parse(change.stdout).problems.map(p => p.rule));
  for (const rule of ['public-access', 'unencrypted', 'deletion', 'secret', 'wildcard-iam', 'open-ingress', 'unpinned-module', 'privileged', 'image-tag']) {
    assert.ok(found.has(rule), rule);
  }
});

test('bad usage exits 2', () => {
  assert.equal(spawnSync(process.execPath, [script], { encoding: 'utf8' }).status, 2);
  assert.equal(spawnSync(process.execPath, [script, '/no/such/file.tf'], { encoding: 'utf8' }).status, 2);
});

test('fenced Terraform and YAML in Markdown are checked, with Markdown line numbers', async () => {
  const { checkFile } = await load();
  const text = 'Intro\n\n```hcl\nresource "aws_s3_bucket" "x" {\n  force_destroy = true\n}\n```\n\n```yaml\nkind: Pod\nspec:\n  containers:\n    - image: app:latest\n```\n\n```sh\npassword = "abcdefgh"\n```\n';
  const found = checkFile('reply.md', text).map(p => `${p.line}:${p.rule}`);
  assert.deepEqual(found, ['5:deletion', '12:limits', '13:image-tag']);
});

test('the author skill ships the same checker', () => {
  const fs = require('node:fs');
  const author = path.resolve(dir, '..', 'infrastructure-change-author', 'scripts', 'check-iac.mjs');
  assert.equal(fs.readFileSync(author, 'utf8'), fs.readFileSync(script, 'utf8'));
});

test('a Deny for every principal is not public access, and an Allow is', async () => {
  const { checkTerraform } = await load();
  const hcl = effect => `statement {\n  sid     = "TLS"\n  effect  = "${effect}"\n  actions = ["s3:GetObject"]\n  principals {\n    type        = "*"\n    identifiers = ["*"]\n  }\n}`;
  assert.deepEqual(checkTerraform(hcl('Deny')), []);
  assert.deepEqual(rules(checkTerraform(hcl('Allow'))), ['public-access']);
  const json = effect => `policy = jsonencode({\n  Statement = [{\n    Effect    = "${effect}"\n    Principal = "*"\n    Action    = "s3:GetObject"\n  }]\n})`;
  assert.deepEqual(checkTerraform(json('Deny')), []);
  assert.deepEqual(rules(checkTerraform(json('Allow'))), ['public-access']);
});
