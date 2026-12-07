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

test('npm release plan publishes only stable version increases', () => {
  assert.deepEqual(releasePlan(pkg('2.0.0'), pkg('2.0.0')), { publish: false, version: '2.0.0' });
  for (const version of ['2.0.1', '2.1.0', '3.0.0']) {
    assert.deepEqual(releasePlan(pkg('2.0.0'), pkg(version)), { publish: true, version });
  }
  assert.throws(() => releasePlan(pkg('2.1.0'), pkg('2.0.9')), /must increase/);
  for (const version of ['2.0.1-beta.1', 'v2.0.1', '02.0.1', 'invalid']) {
    assert.throws(() => releasePlan(pkg('2.0.0'), pkg(version)), /stable X.Y.Z/);
  }
  assert.throws(() => releasePlan(pkg('2.0.0'), { ...pkg('2.0.1'), private: true }), /public scoped/);
  assert.throws(() => releasePlan(pkg('2.0.0'), { ...pkg('2.0.1'), name: 'another-package' }), /public scoped/);
  assert.throws(() => releasePlan(pkg('2.0.0'), { ...pkg('2.0.1'), publishConfig: { access: 'restricted' } }), /public scoped/);
  assert.throws(() => releasePlan({ ...pkg('2.0.0'), name: 'old-package' }, pkg('2.0.1')), /merge package setup/);
  assert.deepEqual(releasePlan({ ...pkg('2.0.0'), name: 'old-package' }, pkg('2.0.0')),
    { publish: false, version: '2.0.0' });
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
  const run = value => spawnSync(process.execPath, [script], {
    cwd: dir, encoding: 'utf8',
    env: { ...process.env, RELEASE_BASE: value, GITHUB_OUTPUT: output },
  });
  assert.equal(run(base).status, 0);
  assert.match(fs.readFileSync(output, 'utf8'), /publish=false/);
  fs.writeFileSync(output, '');
  fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify(pkg('2.0.1')));
  assert.equal(run(base).status, 0);
  assert.equal(fs.readFileSync(output, 'utf8'), 'publish=true\nversion=2.0.1\n');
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
  assert.match(publish, /if: steps\.release\.outputs\.publish == 'true'\n\s+run: node scripts\/check-release-evidence\.mjs/);
  assert.ok(publish.indexOf('run: node scripts/check-release-evidence.mjs') < publish.indexOf('run: npm publish'));
  assert.ok(publish.indexOf('uses: actions/download-artifact@') < publish.indexOf('run: node scripts/check-release-evidence.mjs'));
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
  assert.match(evidence, /MODEL: gpt-oss:120b/);
  assert.match(evidence, /BASE_URL: https:\/\/ollama\.com\/v1/);
  assert.match(evidence, /--stale-only --record/);
  assert.match(evidence, /node scripts\/check-release-evidence\.mjs/);
  assert.match(evidence, /name: release-evidence-\$\{\{ github\.sha \}\}/);
  assert.match(evidence, /path: skills\/\*\/tests\/agent-transcripts\/\*\.json/);
  assert.match(evidence, /overwrite: true/);
  assert.match(workflow, /workflow_dispatch:\n\s+inputs:\n\s+release_base:/);
  assert.equal((workflow.match(/RELEASE_BASE: \$\{\{ inputs\.release_base \|\| github\.event\.before \}\}/g) ?? []).length, 2);
});
