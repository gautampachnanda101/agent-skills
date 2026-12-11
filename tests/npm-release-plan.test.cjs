const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');
const { releasePlan } = require('../scripts/npm-release-plan.cjs');

const pkg = version => ({
  name: '@gpachnanda/agent-skills',
  version, private: false, publishConfig: { access: 'public' },
});

test('npm release plan publishes unpublished main versions and rejects registry downgrades', () => {
  const published = ['0.0.0-stage', '2.0.0', '2.0.1'];
  assert.deepEqual(releasePlan(pkg('2.0.1'), pkg('2.0.1'), published), { publish: false, version: '2.0.1' });
  assert.deepEqual(releasePlan(pkg('2.2.0'), pkg('2.2.0'), published), { publish: true, version: '2.2.0' });
  for (const version of ['2.1.0', '3.0.0']) {
    assert.deepEqual(releasePlan(pkg('2.0.0'), pkg(version), published), { publish: true, version });
  }
  assert.deepEqual(releasePlan(pkg('3.0.0'), pkg('2.2.0'), ['2.1.0']), { publish: true, version: '2.2.0' });
  assert.deepEqual(releasePlan(pkg('3.9.9'), pkg('3.10.0'), ['3.9.0', '3.2.0']), { publish: true, version: '3.10.0' });
  assert.deepEqual(releasePlan(pkg('3.0.0'), pkg('2.1.0'), ['2.1.0']), { publish: false, version: '2.1.0' });
  assert.throws(() => releasePlan(pkg('3.0.0'), pkg('2.2.0'), ['2.1.0', '3.0.0']), /newer than.*published/);
  assert.throws(() => releasePlan(pkg('2.0.0'), pkg('2.1.0'), ['2.2.0']), /newer than.*published/);
  for (const invalid of [undefined, [], ['2.1.0-beta.1'], [null], '2.1.0']) {
    assert.throws(() => releasePlan(pkg('3.0.0'), pkg('2.2.0'), invalid), /published npm versions/);
  }
  for (const version of ['2.0.1-beta.1', 'v2.0.1', '02.0.1', 'invalid']) {
    assert.throws(() => releasePlan(pkg('2.0.0'), pkg(version)), /stable X.Y.Z/);
  }
  assert.throws(() => releasePlan(pkg('2.0.0'), { ...pkg('2.0.1'), private: true }), /public scoped/);
  assert.throws(() => releasePlan(pkg('2.0.0'), { ...pkg('2.0.1'), name: 'another-package' }), /public scoped/);
  assert.throws(() => releasePlan(pkg('2.0.0'), { ...pkg('2.0.1'), publishConfig: { access: 'restricted' } }), /public scoped/);
  assert.throws(() => releasePlan({ ...pkg('2.0.0'), name: 'old-package' }, pkg('2.0.1'), published), /merge package setup/);
  assert.throws(() => releasePlan({ ...pkg('2.0.0'), name: 'old-package' }, pkg('2.0.0'), ['2.0.0']), /merge package setup/);
});

test('npm release plan CLI compares real commits and writes GitHub outputs', t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'npm-release-plan-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const git = (...args) => {
    const result = spawnSync('git', args, { cwd: dir, encoding: 'utf8' });
    assert.equal(result.status, 0, result.stderr);
    return result.stdout.trim();
  };
  fs.mkdirSync(path.join(dir, 'scripts'));
  const script = path.join(dir, 'scripts/npm-release-plan.cjs');
  fs.copyFileSync(path.resolve(__dirname, '../scripts/npm-release-plan.cjs'), script);
  git('init', '-q');
  git('config', 'user.email', 'test@example.invalid');
  git('config', 'user.name', 'Test');
  fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify(pkg('2.0.0')));
  git('add', '.');
  git('-c', 'core.hooksPath=/dev/null', 'commit', '-qm', 'base');
  const base = git('rev-parse', 'HEAD');
  const output = path.join(dir, 'output');
  const npm = path.join(dir, 'npm');
  fs.writeFileSync(npm, '#!/usr/bin/env node\nif (process.env.FAKE_NPM_FAIL) process.exit(1);\nprocess.stdout.write(process.env.FAKE_NPM_VERSIONS);\n', { mode: 0o755 });
  const run = (value, overrides = {}) => spawnSync(process.execPath, [script], {
    cwd: dir, encoding: 'utf8',
    env: { ...process.env, PATH: `${dir}${path.delimiter}${process.env.PATH}`, RELEASE_BASE: value,
      GITHUB_OUTPUT: output, FAKE_NPM_VERSIONS: '["2.0.0"]', ...overrides },
  });
  assert.equal(run(base).status, 0);
  assert.match(fs.readFileSync(output, 'utf8'), /publish=false/);
  fs.writeFileSync(output, '');
  assert.equal(run(base, { FAKE_NPM_VERSIONS: '["1.0.0"]' }).status, 0);
  assert.equal(fs.readFileSync(output, 'utf8'), 'publish=true\nversion=2.0.0\n');
  fs.writeFileSync(output, '');
  fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify(pkg('2.0.1')));
  assert.equal(run(base).status, 0);
  assert.equal(fs.readFileSync(output, 'utf8'), 'publish=true\nversion=2.0.1\n');
  fs.writeFileSync(output, '');
  const published = run(base, { FAKE_NPM_VERSIONS: '["2.1.0"]' });
  assert.equal(published.status, 1);
  assert.match(published.stderr, /newer than.*published/);
  assert.equal(fs.readFileSync(output, 'utf8'), '');
  const unavailable = run(base, { FAKE_NPM_FAIL: '1' });
  assert.equal(unavailable.status, 1);
  assert.equal(fs.readFileSync(output, 'utf8'), '');
  const malformed = run(base, { FAKE_NPM_VERSIONS: 'not-json' });
  assert.equal(malformed.status, 1);
  assert.equal(fs.readFileSync(output, 'utf8'), '');
  for (const invalid of ['', 'main', '0'.repeat(40), 'f'.repeat(40)]) {
    const result = run(invalid);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /npm-release-plan/);
  }
});

test('npm publishing is gated on every Verify job and cannot run on pull requests', () => {
  const workflow = fs.readFileSync(path.resolve(__dirname, '../.github/workflows/verify.yml'), 'utf8');
  const publish = workflow.split('  npm-publish:\n')[1].split('\n  verify:\n')[0];
  assert.match(publish, /needs: \[verify, secrets, techdocs-public, skill-llm, plugin-manifest, release-evidence\]/);
  assert.match(publish, /if: \(github\.event_name == 'push' \|\| github\.event_name == 'workflow_dispatch'\) && github\.ref == 'refs\/heads\/main'/);
  assert.match(publish, /ref: \$\{\{ github\.sha \}\}/);
  assert.match(publish, /id-token: write/);
  assert.doesNotMatch(publish, /secrets\.|NODE_AUTH_TOKEN|continue-on-error|always\(\)/);
  assert.match(publish, /npm publish --provenance --ignore-scripts --access public --registry https:\/\/registry\.npmjs\.org/);
  assert.equal((publish.match(/if: steps\.release\.outputs\.publish == 'true'/g) ?? []).length, 5);
  assert.match(publish, /if: steps\.release\.outputs\.publish == 'true'\n\s+run: \|\n\s+node scripts\/check-release-evidence\.mjs --min-rate 1/);
  assert.match(publish, /node scripts\/release-preflight\.mjs --min-rate 1/);
  assert.ok(publish.indexOf('run: node scripts/check-release-evidence.mjs') < publish.indexOf('run: npm publish'));
  assert.ok(publish.indexOf('uses: actions/download-artifact@') < publish.indexOf('node scripts/check-release-evidence.mjs --min-rate 1'));
  assert.match(publish, /name: release-evidence-\$\{\{ github\.sha \}\}\n\s+path: skills/);
});

test('Ollama Cloud evidence runs only for verified main releases with a step-scoped secret', () => {
  const workflow = fs.readFileSync(path.resolve(__dirname, '../.github/workflows/verify.yml'), 'utf8');
  const evidence = workflow.split('  release-evidence:\n')[1].split('\n  npm-publish:\n')[0];
  assert.match(evidence, /needs: \[verify, secrets, techdocs-public, skill-llm, plugin-manifest\]/);
  assert.match(evidence, /if: \(github\.event_name == 'push' \|\| github\.event_name == 'workflow_dispatch'\) && github\.ref == 'refs\/heads\/main'/);
  assert.match(evidence, /permissions:\n\s+contents: read/);
  assert.doesNotMatch(evidence, /id-token: write|contents: write|continue-on-error|pull_request_target/);
  assert.match(evidence, /persist-credentials: false/);
  assert.match(evidence, /OPENAI_API_KEY: \$\{\{ secrets\.OLLAMA_API_KEY \}\}/);
  assert.match(evidence, /MODEL: deepseek-v4\.1-flash/);
  assert.match(evidence, /BASE_URL: https:\/\/ollama\.com\/v1/);
  assert.match(evidence, /--stale-only --runs 3 --record/);
  assert.match(evidence, /--stale-only --runs 3 --record/);
  assert.match(evidence, /node scripts\/check-release-evidence\.mjs --min-rate 1/);
  assert.match(evidence, /node scripts\/release-preflight\.mjs --min-rate 1/);
  assert.match(evidence, /name: release-evidence-\$\{\{ github\.sha \}\}/);
  assert.match(evidence, /path: skills\/\*\/tests\/agent-transcripts\/\*\.json/);
  assert.match(evidence, /overwrite: true/);
  assert.match(workflow, /workflow_dispatch:\n\s+inputs:\n\s+release_base:/);
  assert.equal((workflow.match(/RELEASE_BASE: \$\{\{ inputs\.release_base \|\| github\.event\.before \}\}/g) ?? []).length, 2);
});
