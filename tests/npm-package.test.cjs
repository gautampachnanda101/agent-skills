const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');

const root = path.resolve(__dirname, '..');
const skill = 'backstage-catalog-builder';

test('packed npm CLI supports the documented install, update and validation journeys', async t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'skill-package-blackbox-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const env = {
    ...process.env,
    npm_config_cache: path.join(dir, 'cache'),
    npm_config_update_notifier: 'false',
  };
  const run = (command, args, cwd = dir) =>
    spawnSync(command, args, { cwd, env, encoding: 'utf8', timeout: 60_000 });
  const packed = run('npm', ['pack', '--offline', '--json', '--pack-destination', dir], root);
  assert.equal(packed.status, 0, packed.stderr);
  const tarball = path.join(dir, JSON.parse(packed.stdout)[0].filename);
  const dest = path.join(dir, 'project with spaces', '.agents', 'skills');
  const cli = (...args) => run('npm', [
    'exec', '--offline', '--yes', '--package', tarball, '--',
    'agent-skills-local', ...args,
  ]);
  const installed = path.join(dest, skill);

  await t.test('installs outside the source checkout and refreshes the whole installed skill', () => {
    const first = cli('--dest', dest, '--skill', skill);
    assert.equal(first.status, 0, first.stderr);
    assert.match(first.stdout, /Installed backstage-catalog-builder/);
    assert.match(fs.readFileSync(path.join(installed, 'repository-wizard.md'), 'utf8'), /Terraform/);
    fs.writeFileSync(path.join(installed, 'local-note.txt'), 'a local change');
    const conflict = cli('--dest', dest, '--skill', skill);
    assert.equal(conflict.status, 1, conflict.stderr);
    assert.match(conflict.stderr, /Protected existing skill/);
    assert.equal(fs.readFileSync(path.join(installed, 'local-note.txt'), 'utf8'), 'a local change');
    const update = cli('--dest', dest, '--skill', skill, '--update');
    assert.equal(update.status, 0, update.stderr);
    assert.equal(fs.existsSync(path.join(installed, 'local-note.txt')), false);
    assert.equal(
      fs.readFileSync(path.join(installed, 'SKILL.md'), 'utf8'),
      fs.readFileSync(path.join(root, 'skills', skill, 'SKILL.md'), 'utf8'),
    );
  });

  await t.test('rejects invalid input and protects files owned by another author', () => {
    for (const args of [[], ['--dest'], ['--dest', dest, '--skill', '../escape'], ['--dest', dest, '--skill', 'not-a-bundled-skill']]) {
      const result = cli(...args);
      assert.equal(result.status, 1, `${args.join(' ')}: ${result.stderr}`);
      assert.doesNotMatch(result.stdout, /Installed /);
    }
    const otherDest = path.join(dir, 'user skills');
    const otherSkill = path.join(otherDest, skill);
    fs.mkdirSync(otherSkill, { recursive: true });
    const own = `---\nname: ${skill}\nmetadata:\n  author: another-author\n---\n`;
    fs.writeFileSync(path.join(otherSkill, 'SKILL.md'), own);
    const result = cli('--dest', otherDest, '--skill', skill, '--update');
    assert.equal(result.status, 1, result.stderr);
    assert.equal(fs.readFileSync(path.join(otherSkill, 'SKILL.md'), 'utf8'), own);
  });

  await t.test('installed descriptor and TechDocs commands validate a bundle and detect a broken page', () => {
    const project = path.join(dir, 'catalog project');
    fs.mkdirSync(path.join(project, 'docs'), { recursive: true });
    fs.writeFileSync(path.join(project, 'catalog-info.yaml'), `apiVersion: backstage.io/v1alpha1
kind: Component
metadata:
  name: ledger-sync
  annotations:
    backstage.io/techdocs-ref: dir:./
spec:
  type: service
  lifecycle: experimental
  owner: group:default/payments
`);
    fs.writeFileSync(path.join(project, 'mkdocs.yaml'), `site_name: ledger-sync
plugins:
  - techdocs-core
nav:
  - Home: index.md
`);
    fs.writeFileSync(path.join(project, 'docs/index.md'), '# Ledger sync\n');
    for (const checker of ['check-descriptors.mjs', 'check-techdocs.mjs']) {
      const result = run(process.execPath, [
        path.join(installed, 'scripts', checker), '--strict', 'catalog-info.yaml',
      ], project);
      assert.equal(result.status, 0, result.stdout + result.stderr);
    }
    fs.rmSync(path.join(project, 'docs/index.md'));
    const broken = run(process.execPath, [
      path.join(installed, 'scripts/check-techdocs.mjs'), '--strict', 'catalog-info.yaml',
    ], project);
    assert.equal(broken.status, 1, broken.stdout + broken.stderr);
    assert.match(broken.stdout, /index\.md/);
  });
});
