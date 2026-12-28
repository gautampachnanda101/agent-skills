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
  const packageInfo = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
  assert.equal(packageInfo.name, '@gpachnanda/agent-skills');
  assert.equal(packageInfo.private, false);
  assert.equal(packageInfo.publishConfig.access, 'public');
  assert.equal(packageInfo.bin['agent-skills'], packageInfo.bin['agent-skills-local']);
  assert.equal(packageInfo.scripts, undefined, 'package must not execute install lifecycle scripts');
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
      if (!args.length) assert.match(result.stderr, /requires a terminal; use --dest/);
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

  await t.test('update command refreshes only installed skills and reports missing installations', () => {
    const updateDest = path.join(dir, 'command updates');
    const empty = cli('update', '--dest', updateDest);
    assert.equal(empty.status, 1, empty.stderr);
    assert.match(empty.stderr, /No installed bundled skills/);
    assert.equal(fs.existsSync(updateDest), false);
    assert.equal(cli('install', '--dest', updateDest, '--skill', skill).status, 0);
    const update = cli('update', '--dest', updateDest);
    assert.equal(update.status, 0, update.stderr);
    assert.match(update.stdout, /Replace backstage-catalog-builder: \d+\.\d+\.\d+ -> \d+\.\d+\.\d+ \(bundled\)/);
    assert.deepEqual(fs.readdirSync(updateDest), [skill]);
    const missing = cli('update', '--dest', updateDest, '--skill', 'documentation-author');
    assert.equal(missing.status, 1, missing.stderr);
    assert.match(missing.stderr, /No installed bundled skills/);
  });

  await t.test('status lists installed skills without changing them or hiding foreign skills', () => {
    const statusDest = path.join(dir, 'status skills');
    assert.equal(cli('install', '--dest', statusDest, '--skill', skill).status, 0);
    const descriptor = path.join(statusDest, skill, 'SKILL.md');
    const original = fs.readFileSync(descriptor, 'utf8');
    fs.writeFileSync(descriptor, original.replace(/version: ["']?\d+\.\d+\.\d+["']?/, 'version: 0.0.1'));
    const foreign = path.join(statusDest, 'my-skill');
    fs.mkdirSync(foreign);
    fs.writeFileSync(path.join(foreign, 'SKILL.md'), '---\nname: my-skill\n---\n');
    const foreignMatch = path.join(statusDest, 'documentation-author');
    fs.mkdirSync(foreignMatch);
    fs.writeFileSync(path.join(foreignMatch, 'SKILL.md'), '---\nname: documentation-author\nmetadata:\n  author: another-author\n  version: 1.0.0\n---\n');
    fs.symlinkSync(foreign, path.join(statusDest, 'linked-skill'), 'dir');
    const result = cli('status', '--dest', statusDest);
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /backstage-catalog-builder: 0\.0\.1 \(bundled \d+\.\d+\.\d+, update available\)/);
    assert.match(result.stdout, /my-skill: version unavailable \(not bundled\)/);
    assert.match(result.stdout, /documentation-author: 1\.0\.0 \(bundled name, ownership not verified\)/);
    assert.match(result.stdout, /linked-skill: symbolic link \(not inspected\)/);
    assert.match(fs.readFileSync(descriptor, 'utf8'), /version: 0\.0\.1/);
    const absent = path.join(dir, 'missing-status-destination');
    const missing = cli('status', '--dest', absent);
    assert.equal(missing.status, 0, missing.stderr);
    assert.match(missing.stdout, /No skills directory/);
    assert.equal(fs.existsSync(absent), false);
    assert.match(cli('status').stderr, /requires a terminal/);
    assert.equal(cli('status', '--dest', statusDest, '--update').status, 1);
  });

  await t.test('packed wizard previews, confirms, cancels and protects existing skills', async t => {
    const prefix = path.join(dir, 'wizard package');
    const installPackage = run('npm', [
      'install', '--offline', '--ignore-scripts', '--no-audit', '--no-fund',
      '--prefix', prefix, tarball,
    ]);
    assert.equal(installPackage.status, 0, installPackage.stderr);
    const bin = path.join(prefix, 'node_modules', '@gpachnanda', 'agent-skills', 'scripts', 'skill-install.cjs');
    assert.equal(fs.existsSync(path.join(prefix, 'node_modules', '.bin', 'agent-skills')), true);
    // Simulate only terminal detection; exercise the packaged process and real stdin.
    const tty = path.join(dir, 'terminal.cjs');
    fs.writeFileSync(tty, 'process.stdin.isTTY = true; process.stdout.isTTY = true;\n');
    const names = fs.readdirSync(path.join(root, 'skills')).filter(name =>
      fs.existsSync(path.join(root, 'skills', name, 'SKILL.md'))).sort();
    const skillChoice = String(names.indexOf(skill) + 2);
    const wizard = (answers, cwd, ...args) => spawnSync(process.execPath, ['--require', tty, bin, ...args], {
      cwd, env, input: answers.join('\n') + '\n', encoding: 'utf8', timeout: 15_000,
    });
    const project = name => {
      const location = path.join(dir, name);
      fs.mkdirSync(location);
      return location;
    };

    await t.test('status chooses a scope interactively and lists project skills', () => {
      const cwd = project('status project');
      const dest = path.join(cwd, '.agents', 'skills');
      assert.equal(cli('install', '--dest', dest, '--skill', skill).status, 0);
      const result = wizard(['invalid', '1'], cwd, 'status');
      assert.equal(result.status, 0, result.stderr);
      assert.match(result.stdout, /Enter a number from 1 to 4/);
      const plainOutput = result.stdout.replace(/\x1b\[[0-9;]*m/g, '');
      assert.match(plainOutput, /backstage-catalog-builder: \d+\.\d+\.\d+ \(bundled \d+\.\d+\.\d+, up to date\)/);
      assert.doesNotMatch(result.stdout, /\.github\/skills[\s\S]*No skills directory/);
      const custom = wizard(['4', dest], cwd, 'status');
      assert.equal(custom.status, 0, custom.stderr);
      assert.match(custom.stdout, /backstage-catalog-builder: \d+\.\d+\.\d+/);
    });

    await t.test('status discovers documented project and personal assistant locations', () => {
      const cwd = project('status all locations');
      const home = project('status home');
      const projectDirs = ['.agents', '.github', '.claude', '.kiro', '.cline', '.opencode', '.gemini', '.cursor', '.windsurf'];
      const homeDirs = ['.agents', '.copilot', '.claude', '.kiro', '.cline', '.config/opencode', '.gemini', '.cursor', '.codeium/windsurf'];
      const createSkills = (base, dirs, prefix) => dirs.forEach((location, index) => {
        const name = `${prefix}-${index}`;
        const target = path.join(base, location, 'skills', name);
        fs.mkdirSync(target, { recursive: true });
        fs.writeFileSync(path.join(target, 'SKILL.md'), `---\nname: ${name}\n---\n`);
      });
      createSkills(cwd, projectDirs, 'project-skill');
      createSkills(home, homeDirs, 'personal-skill');
      const runStatus = choice => spawnSync(process.execPath, ['--require', tty, bin, 'status'], {
        cwd, env: { ...env, HOME: home, USERPROFILE: home },
        input: `${choice}\n`, encoding: 'utf8', timeout: 15_000,
      });
      const projectStatus = runStatus('1');
      const personalStatus = runStatus('2');
      const bothStatus = runStatus('3');
      for (const result of [projectStatus, personalStatus, bothStatus]) assert.equal(result.status, 0, result.stderr);
      for (let i = 0; i < projectDirs.length; i++) {
        assert.ok(projectStatus.stdout.includes(`project-skill-${i}:`));
        assert.ok(bothStatus.stdout.includes(`project-skill-${i}:`));
      }
      for (let i = 0; i < homeDirs.length; i++) {
        assert.ok(personalStatus.stdout.includes(`personal-skill-${i}:`));
        assert.ok(bothStatus.stdout.includes(`personal-skill-${i}:`));
      }
      assert.doesNotMatch(projectStatus.stdout, /personal-skill-/);
      assert.doesNotMatch(personalStatus.stdout, /project-skill-/);
    });

    await t.test('requires final confirmation and reprompts invalid choices', () => {
      const cwd = project('wizard cancelled');
      const result = wizard(['invalid', '1', '1', skillChoice, ''], cwd);
      assert.equal(result.status, 0, result.stderr);
      assert.match(result.stdout, /Enter a number from 1 to 2/);
      assert.match(result.stdout, /Install backstage-catalog-builder/);
      assert.match(result.stdout, /Installation cancelled/);
      assert.doesNotMatch(result.stdout, /Installation summary/);
      assert.deepEqual(fs.readdirSync(cwd), []);
    });

    await t.test('uses color for terminal choices and respects color opt-outs', () => {
      const cwd = project('wizard colors');
      const runWithEnv = overrides => {
        const environment = { ...env, TERM: 'xterm-256color', ...overrides };
        if (overrides.NO_COLOR === undefined) delete environment.NO_COLOR;
        return spawnSync(process.execPath, ['--require', tty, bin], {
          cwd, env: environment, input: `1\n1\n${skillChoice}\nn\n`,
          encoding: 'utf8', timeout: 15_000,
        });
      };
      const colored = runWithEnv({});
      assert.equal(colored.status, 0, colored.stderr);
      assert.match(colored.stdout, /\x1b\[1;36mAssistant skills directory\x1b\[0m/);
      assert.match(colored.stdout, /\x1b\[36m1\.\x1b\[0m/);
      for (const overrides of [{ NO_COLOR: '1' }, { TERM: 'dumb' }]) {
        const plain = runWithEnv(overrides);
        assert.equal(plain.status, 0, plain.stderr);
        assert.doesNotMatch(plain.stdout, /\x1b\[/);
      }
    });

    await t.test('help is structured and colored only for supported terminals', () => {
      const cwd = project('help output');
      const help = (overrides, args = ['--help'], terminal = true) => {
        const environment = { ...env, TERM: 'xterm-256color', ...overrides };
        if (overrides.NO_COLOR === undefined) delete environment.NO_COLOR;
        const nodeArgs = terminal ? ['--require', tty, bin, ...args] : [bin, ...args];
        return spawnSync(process.execPath, nodeArgs, { cwd, env: environment, encoding: 'utf8' });
      };
      const colored = help({});
      const plain = help({}, ['--help'], false);
      assert.equal(colored.status, 0, colored.stderr);
      assert.equal(plain.status, 0, plain.stderr);
      assert.match(colored.stdout, /\x1b\[1;36mCommands\x1b\[0m/);
      assert.match(plain.stdout, /status\s+List installed skills/);
      assert.match(plain.stdout, /--dest <directory>/);
      assert.equal(colored.stdout.replace(/\x1b\[[0-9;]*m/g, ''), plain.stdout);
      for (const overrides of [{ NO_COLOR: '1' }, { TERM: 'dumb' }]) {
        assert.equal(help(overrides).stdout, plain.stdout);
      }
      assert.equal(help({}, ['status', '--help'], false).stdout, plain.stdout);
    });

    await t.test('installs a selected skill into the project and confirms replacement', () => {
      const cwd = project('wizard selected');
      const target = path.join(cwd, '.agents', 'skills', skill);
      const first = wizard(['1', '1', skillChoice, 'yes'], cwd);
      assert.equal(first.status, 0, first.stderr);
      assert.match(first.stdout, /Installation summary/);
      assert.match(first.stdout, /Installed backstage-catalog-builder \(\d+\.\d+\.\d+\)/);
      assert.match(first.stdout, /Completed 1 skill copy across 1 destination\./);
      assert.equal(fs.readFileSync(path.join(target, 'SKILL.md'), 'utf8'),
        fs.readFileSync(path.join(root, 'skills', skill, 'SKILL.md'), 'utf8'));
      fs.writeFileSync(path.join(target, 'local.txt'), 'preserve until confirmed');
      const cancel = wizard(['1', '1', skillChoice, 'n'], cwd);
      assert.equal(cancel.status, 0, cancel.stderr);
      assert.match(cancel.stdout, /Replace backstage-catalog-builder/);
      assert.match(cancel.stdout, /removes local modifications/);
      assert.equal(fs.existsSync(path.join(target, 'local.txt')), true);
      const update = wizard(['1', '1', skillChoice, 'y'], cwd);
      assert.equal(update.status, 0, update.stderr);
      assert.match(update.stdout, /Updated backstage-catalog-builder \(1\.5\.2, unchanged\)/);
      assert.equal(fs.existsSync(path.join(target, 'local.txt')), false);
    });

    await t.test('previews and installs one skill into all four locations', () => {
      const cwd = project('wizard all locations');
      const dirs = ['.agents', '.claude', '.kiro', '.cline'];
      const cancel = wizard(['1', '6', skillChoice, 'n'], cwd);
      assert.equal(cancel.status, 0, cancel.stderr);
      assert.match(cancel.stdout, /duplicate skills/);
      for (const dir of dirs) {
        assert.ok(cancel.stdout.includes(path.join(cwd, dir, 'skills')));
        assert.equal(fs.existsSync(path.join(cwd, dir)), false);
      }
      const result = wizard(['1', '6', skillChoice, 'y'], cwd);
      assert.equal(result.status, 0, result.stderr);
      const summary = result.stdout.split('Installation summary')[1];
      assert.ok(summary);
      assert.match(summary, /Completed 4 skill copies across 4 destinations\./);
      for (const dir of dirs) {
        assert.ok(summary.includes(path.join(cwd, dir, 'skills')));
        assert.equal(fs.readFileSync(path.join(cwd, dir, 'skills', skill, 'SKILL.md'), 'utf8'),
          fs.readFileSync(path.join(root, 'skills', skill, 'SKILL.md'), 'utf8'));
      }
    });

    await t.test('installs all bundled skills in all personal locations', () => {
      const cwd = project('wizard all personal');
      const home = project('wizard isolated home');
      const result = spawnSync(process.execPath, ['--require', tty, bin], {
        cwd, env: { ...env, HOME: home, USERPROFILE: home },
        input: '2\n6\n1\ny\n', encoding: 'utf8', timeout: 15_000,
      });
      assert.equal(result.status, 0, result.stderr);
      for (const dir of ['.agents', '.claude', '.kiro', '.cline']) {
        assert.deepEqual(fs.readdirSync(path.join(home, dir, 'skills')).sort(), names);
      }
      assert.deepEqual(fs.readdirSync(cwd), []);
    });

    await t.test('all locations preflight protects foreign skills before any writes', () => {
      const cwd = project('wizard all protected');
      const foreign = path.join(cwd, '.cline', 'skills', skill);
      fs.mkdirSync(foreign, { recursive: true });
      fs.writeFileSync(path.join(foreign, 'SKILL.md'), `---\nname: ${skill}\nmetadata:\n  author: another-author\n---\n`);
      const result = wizard(['1', '6', skillChoice, 'y'], cwd);
      assert.equal(result.status, 1);
      assert.match(result.stderr, /Protected existing skill/);
      assert.doesNotMatch(result.stdout, /Installation summary/);
      assert.equal(fs.existsSync(path.join(cwd, '.agents')), false);
      assert.match(fs.readFileSync(path.join(foreign, 'SKILL.md'), 'utf8'), /another-author/);
    });

    await t.test('summarizes new and replaced skills separately in a mixed installation', () => {
      const cwd = project('wizard mixed installation');
      assert.equal(wizard(['1', '1', skillChoice, 'y'], cwd).status, 0);
      const result = wizard(['1', '1', '1', 'y'], cwd);
      assert.equal(result.status, 0, result.stderr);
      const summary = result.stdout.split('Installation summary')[1];
      assert.match(summary, /Updated backstage-catalog-builder \(1\.5\.2, unchanged\)/);
      assert.match(summary, /Installed documentation-author \(\d+\.\d+\.\d+\)/);
      assert.ok(summary.includes(`Completed ${names.length} skill copies across 1 destination.`));
    });

    await t.test('all locations update only skills already present at each destination', () => {
      const cwd = project('wizard all updates');
      assert.equal(wizard(['1', '1', skillChoice, 'y'], cwd).status, 0);
      const result = wizard(['1', '6', '1', 'y'], cwd, 'update');
      assert.equal(result.status, 0, result.stderr);
      assert.match(result.stdout, /Replace backstage-catalog-builder/);
      assert.match(result.stdout, /Completed 1 skill copy across 1 destination\./);
      for (const dir of ['.claude', '.kiro', '.cline']) {
        assert.equal(fs.existsSync(path.join(cwd, dir)), false);
      }
    });

    await t.test('update wizard discovers installed skills and previews installed to bundled versions', () => {
      const cwd = project('wizard updates');
      const target = path.join(cwd, '.agents', 'skills', skill);
      assert.equal(wizard(['1', '1', skillChoice, 'y'], cwd).status, 0);
      const descriptor = path.join(target, 'SKILL.md');
      fs.writeFileSync(descriptor, fs.readFileSync(descriptor, 'utf8').replace(/version: ["']?\d+\.\d+\.\d+["']?/, 'version: 0.0.1'));
      const cancel = wizard(['1', '1', '1', 'n'], cwd, 'update');
      assert.equal(cancel.status, 0, cancel.stderr);
      assert.match(cancel.stdout, /Installed skills to update/);
      assert.match(cancel.stdout, /Replace backstage-catalog-builder: 0\.0\.1 -> \d+\.\d+\.\d+/);
      assert.match(fs.readFileSync(descriptor, 'utf8'), /version: 0\.0\.1/);
      const update = wizard(['1', '1', '1', 'yes'], cwd, 'update');
      assert.equal(update.status, 0, update.stderr);
      assert.deepEqual(fs.readdirSync(path.dirname(target)), [skill]);
      assert.equal(fs.readFileSync(descriptor, 'utf8'),
        fs.readFileSync(path.join(root, 'skills', skill, 'SKILL.md'), 'utf8'));
      const empty = project('wizard no updates');
      const result = wizard(['1', '1'], empty, 'update');
      assert.equal(result.status, 1, result.stderr);
      assert.match(result.stderr, /No installed bundled skills/);
      assert.deepEqual(fs.readdirSync(empty), []);
    });

    await t.test('installs all bundled skills in a custom path containing spaces', () => {
      const cwd = project('wizard all');
      const result = wizard(['1', '5', 'custom skills', '1', 'y'], cwd);
      assert.equal(result.status, 0, result.stderr);
      assert.deepEqual(fs.readdirSync(path.join(cwd, 'custom skills')).sort(), names);
    });

    await t.test('suggests personal assistant paths without writing before confirmation', () => {
      const cwd = project('wizard personal');
      for (const [choice, folder] of [['1', '.agents'], ['2', '.claude'], ['3', '.kiro'], ['4', '.cline']]) {
        const result = wizard(['2', choice, skillChoice, 'n'], cwd);
        assert.equal(result.status, 0, result.stderr);
        assert.ok(result.stdout.includes(`Destination: ${path.join(os.homedir(), folder, 'skills')}`));
        assert.doesNotMatch(result.stdout, /Installed /);
      }
      assert.deepEqual(fs.readdirSync(cwd), []);
    });

    await t.test('rejects foreign skills, symlinks, empty destinations and closed input', () => {
      const cwd = project('wizard protected');
      const target = path.join(cwd, '.agents', 'skills', skill);
      fs.mkdirSync(target, { recursive: true });
      fs.writeFileSync(path.join(target, 'SKILL.md'), 'foreign content');
      const foreign = wizard(['1', '1', skillChoice, 'y'], cwd);
      assert.equal(foreign.status, 1, foreign.stderr);
      assert.match(foreign.stderr, /Protected existing skill/);
      assert.equal(fs.readFileSync(path.join(target, 'SKILL.md'), 'utf8'), 'foreign content');
      fs.rmSync(target, { recursive: true });
      fs.symlinkSync(path.join(dir, 'absent-target'), target, 'dir');
      const symlink = wizard(['1', '1', skillChoice, 'y'], cwd);
      assert.equal(symlink.status, 1, symlink.stderr);
      assert.match(symlink.stderr, /Protected existing skill/);
      assert.ok(fs.lstatSync(target).isSymbolicLink());
      const empty = wizard(['1', '5', ''], cwd);
      assert.equal(empty.status, 1, empty.stderr);
      assert.match(empty.stderr, /Destination must not be empty/);
      const closed = wizard(['1'], cwd);
      assert.equal(closed.status, 1, closed.stderr);
      assert.match(closed.stderr, /Input closed; installation cancelled/);
    });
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
