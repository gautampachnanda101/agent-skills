const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');

const root = path.resolve(__dirname, '..');
const skills = path.join(root, 'skills');
const checkers = fs.readdirSync(skills).flatMap(skill => {
  const dir = path.join(skills, skill, 'scripts');
  return fs.existsSync(dir) ? fs.readdirSync(dir).filter(n => n.endsWith('.mjs')).map(n => [skill, n]) : [];
});

// A checker that skips main() when its path is a symlink or holds a space
// exits 0 having checked nothing, so a broken file passes silently.
test('every checker runs when reached through a symlink and a path with a space', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'checker entry '));
  try {
    const link = path.join(tmp, 'installed skills');
    fs.symlinkSync(skills, link);
    for (const [skill, name] of checkers) {
      const result = spawnSync(process.execPath, [path.join(link, skill, 'scripts', name)], { encoding: 'utf8' });
      assert.notEqual(result.status, 0, `${skill}/scripts/${name} exited 0 with no input: ${result.stdout}${result.stderr}`);
    }
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('the pre-commit wrapper knows only checkers that exist, and fails on a bad file', () => {
  const hook = path.join(root, 'scripts', 'pre-commit-hook.mjs');
  const text = fs.readFileSync(hook, 'utf8');
  for (const [, name, skill] of text.matchAll(/'(check-[a-z-]+)': \['([a-z-]+)'/g)) {
    assert.ok(fs.existsSync(path.join(skills, skill, 'scripts', `${name}.mjs`)), `${name} in ${skill}`);
  }
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'hook-'));
  try {
    const bad = path.join(tmp, 'page.md');
    const good = path.join(tmp, 'good.md');
    fs.writeFileSync(bad, '# Page\n\nSee [here](x.md).\n');
    fs.writeFileSync(good, '# Page\n\nSee the [install guide](x.md).\n');
    const failed = spawnSync(process.execPath, [hook, 'check-page', good, bad], { encoding: 'utf8' });
    assert.equal(failed.status, 1, failed.stdout + failed.stderr);
    const passed = spawnSync(process.execPath, [hook, 'check-page', good], { encoding: 'utf8' });
    assert.equal(passed.status, 0, passed.stdout + passed.stderr);
    const unknown = spawnSync(process.execPath, [hook, 'check-nothing', good], { encoding: 'utf8' });
    assert.equal(unknown.status, 2);
    // Single-file checkers run once per file rather than refusing several.
    const notes = spawnSync(process.execPath, [hook, 'check-release-notes', good, bad], { encoding: 'utf8' });
    assert.notEqual(notes.status, 2, notes.stdout + notes.stderr);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('.pre-commit-hooks.yaml lists every checker the wrapper knows, through the wrapper', () => {
  const hooks = fs.readFileSync(path.join(root, '.pre-commit-hooks.yaml'), 'utf8');
  const wrapper = fs.readFileSync(path.join(root, 'scripts', 'pre-commit-hook.mjs'), 'utf8');
  for (const [, name] of wrapper.matchAll(/'(check-[a-z-]+)': \[/g)) {
    assert.match(hooks, new RegExp(`- id: ${name}\\n[\\s\\S]*?entry: scripts/pre-commit-hook\\.mjs ${name}\\n`), name);
  }
});
