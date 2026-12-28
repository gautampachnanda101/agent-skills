const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');

const root = path.resolve(__dirname, '..');
const script = path.join(root, 'scripts/skill-install.cjs');
const skill = 'backstage-catalog-builder';

function setup(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'npm-skill-install-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const dest = path.join(dir, 'skills with spaces');
  const run = (...args) => spawnSync(process.execPath, [script, ...args], { cwd: root, encoding: 'utf8' });
  return { dir, dest, run };
}

test('installs the selected bundled skill, including its guides and templates', t => {
  const { dest, run } = setup(t);
  const result = run('--dest', dest, '--skill', skill);
  assert.equal(result.status, 0, result.stderr);
  for (const file of ['SKILL.md', 'repository-wizard.md', 'scripts/check-descriptors.mjs']) {
    assert.equal(fs.readFileSync(path.join(dest, skill, file), 'utf8'),
      fs.readFileSync(path.join(root, 'skills', skill, file), 'utf8'));
  }
  assert.deepEqual(fs.readdirSync(dest), [skill]);
});

test('conflicts prevent all copying and an explicit update replaces a matching owned skill', t => {
  const { dest, run } = setup(t);
  assert.equal(run('--dest', dest, '--skill', skill).status, 0);
  fs.writeFileSync(path.join(dest, skill, 'stale'), 'old');
  const conflict = run('--dest', dest);
  assert.equal(conflict.status, 1);
  assert.match(conflict.stderr, /Protected existing skill/);
  assert.deepEqual(fs.readdirSync(dest), [skill]);
  const descriptor = path.join(dest, skill, 'SKILL.md');
  fs.writeFileSync(descriptor, fs.readFileSync(descriptor, 'utf8').replace(/version: ["']?\d+\.\d+\.\d+["']?/, 'version: 0.0.1'));
  const update = run('--dest', dest, '--skill', skill, '--update');
  assert.equal(update.status, 0, update.stderr);
  assert.match(update.stdout, /Updated backstage-catalog-builder from 0\.0\.1 to \d+\.\d+\.\d+/);
  assert.equal(fs.existsSync(path.join(dest, skill, 'stale')), false);
});

test('installs all bundled skills when no skill is selected', t => {
  const { dest, run } = setup(t);
  const result = run('--dest', dest);
  assert.equal(result.status, 0, result.stderr);
  const expected = fs.readdirSync(path.join(root, 'skills'), { withFileTypes: true })
    .filter(entry => entry.isDirectory() && fs.existsSync(path.join(root, 'skills', entry.name, 'SKILL.md')))
    .map(entry => entry.name).sort();
  assert.deepEqual(fs.readdirSync(dest).sort(), expected);
});

test('does not replace user-owned skills, links or invalid names', t => {
  const { dest, dir, run } = setup(t);
  fs.mkdirSync(path.join(dest, skill), { recursive: true });
  fs.writeFileSync(path.join(dest, skill, 'SKILL.md'), `---\nname: ${skill}\nmetadata:\n  author: another-author\n---\n`);
  assert.equal(run('--dest', dest, '--skill', skill, '--update').status, 1);
  assert.match(fs.readFileSync(path.join(dest, skill, 'SKILL.md'), 'utf8'), /another-author/);
  assert.equal(run('--dest', dest, '--skill', '../outside').status, 1);
  assert.equal(run('--dest', dest, '--skill', 'nonexistent').status, 1);
  assert.equal(run('--dest', path.join(root, 'skills'), '--skill', skill, '--update').status, 1);
  const linkDest = path.join(dir, 'linked-dest');
  fs.mkdirSync(linkDest);
  fs.symlinkSync(path.join(dest, skill), path.join(linkDest, skill), 'dir');
  assert.equal(run('--dest', linkDest, '--skill', skill, '--update').status, 1);
});

test('local npx invokes the bundled binary without a registry download', t => {
  const { dir, dest } = setup(t);
  const result = spawnSync('npx', ['--offline', '--no-install', 'agent-skills-local', '--dest', dest, '--skill', skill], {
    cwd: root,
    env: { ...process.env, npm_config_cache: path.join(dir, 'npm-cache'), npm_config_update_notifier: 'false' },
    encoding: 'utf8',
  });
  assert.equal(result.status, 0, result.stderr);
  assert.ok(fs.existsSync(path.join(dest, skill, 'SKILL.md')));
});
