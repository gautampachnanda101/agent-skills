const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const test = require('node:test');

const root = path.resolve(__dirname, '..');
const script = path.join(root, 'scripts', 'check-vetted-sources.mjs');
const load = () => import(script);
const good = fs.readFileSync(path.join(root, 'vetted-sources.example.yaml'), 'utf8');

test('the documented vetted source configuration passes', async () => {
  const { parseSources, checkSources } = await load();
  assert.deepEqual(checkSources(good), []);
  assert.equal(parseSources(good).length, 3);
  assert.deepEqual(parseSources(good).domains, ['openid.net', 'rfc-editor.org']);
});

test('missing ids, targets, refs, restrictions, and wildcards fail', async () => {
  const { checkSources } = await load();
  const rules = text => checkSources(text).map(problem => problem.rule);
  assert.ok(rules(good.replace('  - id: oidc-core\n', '  - kind: standard\n')).includes('id'));
  assert.ok(rules(good.replace('    target: https://openid.net/specs/openid-connect-core-1_0.html\n', '')).includes('target'));
  assert.ok(rules(good.replace('    target: owner/application\n', '    target: *\n')).includes('target'));
  assert.ok(rules(good.replace('    ref: main\n', '')).includes('version'));
  assert.ok(rules(good.replace('  podcasts: leads-only\n', '')).includes('rules'));
  assert.ok(rules(good.replace('  - openid.net\n', '  - *.net\n')).includes('domain'));
  assert.ok(rules(good.replace('version: 1', 'version: 2')).includes('version'));
});

test('blog and podcast entries must be lead-only', async () => {
  const { checkSources } = await load();
  const changed = good.replace('kind: standard\n    target: https://openid.net/specs/openid-connect-core-1_0.html', 'kind: url\n    target: https://example.com/blog/oidc');
  assert.ok(checkSources(changed).some(problem => problem.rule === 'trust'));
});

test('the command exits 2 on bad usage', () => {
  assert.equal(spawnSync(process.execPath, [script], { encoding: 'utf8' }).status, 2);
});
