#!/usr/bin/env node
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const readline = require('node:readline');

const source = path.resolve(__dirname, '../skills');

function color(text, code) {
  if (!process.stdout.isTTY || process.env.NO_COLOR !== undefined || process.env.TERM === 'dumb') return text;
  return `\x1b[${code}m${text}\x1b[0m`;
}

function usage() {
  const heading = text => color(text, '1;36');
  const command = text => color(text, '36');
  return `${heading('Usage')}
  agent-skills [install|update] [--dest <directory> [--skill <name>] [--update]]
  agent-skills status [--dest <directory>]

${heading('Commands')}
  ${command('install')}  Install bundled skills (default; prompts without options).
  ${command('update')}   Refresh installed bundled skills; prompts without options.
  ${command('status')}   List installed skills; choose a scope or specify --dest.

${heading('Options')}
  ${command('--dest <directory>')}  Use a specific skills directory.
  ${command('--skill <name>')}      Install or update one bundled skill.
  ${command('--update')}            Allow replacement of this project's matching skills.
  ${command('--help')}              Show this help.

${heading('Examples')}
  npx @gpachnanda/agent-skills@latest status
  npx @gpachnanda/agent-skills@latest update
  npx @gpachnanda/agent-skills@latest status --dest ~/.agents/skills

The installer uses its bundled skills and does not access the network.
Replacing a skill removes local edits inside it; foreign skills are protected.
`;
}

function parseArgs(args) {
  const options = { dest: null, skill: null, update: false };
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === '--help') return { help: true };
    if (arg === '--update') options.update = true;
    else if (arg === '--dest' || arg === '--skill') {
      if (!args[i + 1] || args[i + 1].startsWith('--')) throw new Error(`${arg} requires a value`);
      const key = arg.slice(2);
      if (options[key] !== null) throw new Error(`${arg} may be specified only once`);
      options[key] = args[++i];
    } else throw new Error(`Unknown option: ${arg}`);
  }
  if (!options.dest || !options.dest.trim()) throw new Error('--dest is required');
  if (options.skill && !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(options.skill)) {
    throw new Error('Invalid skill name');
  }
  return options;
}

function owned(directory, name) {
  const stat = fs.lstatSync(directory);
  if (!stat.isDirectory() || stat.isSymbolicLink()) return false;
  const entry = path.join(directory, 'SKILL.md');
  if (!fs.existsSync(entry) || !fs.lstatSync(entry).isFile()) return false;
  const text = fs.readFileSync(entry, 'utf8');
  const frontmatter = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(text)?.[1];
  if (!frontmatter) return false;
  return frontmatter.split(/\r?\n/).includes(`name: ${name}`) &&
    frontmatter.split(/\r?\n/).includes('  author: gautampachnanda101');
}

function findVersion(directory) {
  const text = fs.readFileSync(path.join(directory, 'SKILL.md'), 'utf8');
  const metadata = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(text)?.[1];
  return /^metadata:\r?\n(?:[ \t]+.*\r?\n)*?[ \t]+version:[ \t]*["']?(\d+\.\d+\.\d+)["']?[ \t]*\r?$/m.exec(metadata ?? '')?.[1];
}

function version(directory) {
  const found = findVersion(directory);
  if (!found) throw new Error(`Missing or invalid skill version in ${path.join(directory, 'SKILL.md')}`);
  return found;
}

function preview(options, selected) {
  console.log(`\nDestination: ${path.resolve(options.dest)}`);
  let replacing = false;
  for (const name of selected) {
    const target = path.join(options.dest, name);
    const bundled = version(path.join(source, name));
    if (targetExists(target)) {
      if (!owned(target, name)) {
        throw new Error(`Protected existing skill: ${target}; links and skills owned by others cannot be replaced`);
      }
      replacing = true;
      console.log(`  Replace ${name}: ${version(target)} -> ${bundled} (bundled)`);
    } else {
      console.log(`  Install ${name}: ${bundled} (bundled)`);
    }
  }
  if (replacing) console.log(color('Replacement removes local modifications inside the listed existing skills; a pinned older bundle can downgrade versions.', '33'));
  return replacing;
}

function bundledSkills() {
  return fs.readdirSync(source, { withFileTypes: true })
    .filter(entry => entry.isDirectory() && fs.existsSync(path.join(source, entry.name, 'SKILL.md')))
    .map(entry => entry.name).sort();
}

function targetExists(target) {
  try { fs.lstatSync(target); return true; } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    return false;
  }
}

function reportStatus(destinations, { compactMissing = false } = {}) {
  const bundled = new Set(bundledSkills());
  if (!bundled.size) throw new Error('No bundled skills found');
  let existingDestinations = 0;
  for (const dest of destinations) {
    if (!targetExists(dest) && compactMissing) continue;
    existingDestinations++;
    console.log(`\n${color('Skill status', '1;36')}`);
    console.log(`Destination: ${dest}`);
    if (!targetExists(dest)) {
      const missingCount = bundled.size;
      console.log(`  ${color(`No skills directory; ${missingCount} bundled skill${missingCount === 1 ? '' : 's'} not installed here.`, '33')}`);
      continue;
    }
    let count = 0;
    const bundledFound = new Set();
    for (const entry of fs.readdirSync(dest, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      const directory = path.join(dest, entry.name);
      if (entry.isSymbolicLink()) {
        console.log(`  ${entry.name}: ${color('symbolic link (not inspected)', '33')}`);
        count++;
        continue;
      }
      if (!entry.isDirectory() || !targetExists(path.join(directory, 'SKILL.md'))) continue;
      const entryFile = path.join(directory, 'SKILL.md');
      if (!fs.lstatSync(entryFile).isFile()) {
        console.log(`  ${entry.name}: ${color('SKILL.md is not a regular file', '31')}`);
        count++;
        continue;
      }
      const installed = findVersion(directory) ?? 'version unavailable';
      let label = 'not bundled';
      if (bundled.has(entry.name)) {
        bundledFound.add(entry.name);
        const bundledVersion = version(path.join(source, entry.name));
        label = owned(directory, entry.name)
          ? `bundled ${bundledVersion}${installed === bundledVersion ? ', up to date' : ''}`
          : 'bundled name, ownership not verified';
      }
      let statusText;
      if (!bundled.has(entry.name)) statusText = color(label, '33');
      else if (owned(directory, entry.name) && installed === version(path.join(source, entry.name))) statusText = color(label, '32');
      else if (owned(directory, entry.name)) statusText = color(`${label}, update available`, '33');
      else statusText = color(label, '33');
      console.log(`  ${entry.name}: ${installed} (${statusText})`);
      count++;
    }
    const missing = [...bundled].filter(name => !bundledFound.has(name)).sort();
    for (const name of missing) {
      console.log(`  ${name}: ${color(`not installed (bundled ${version(path.join(source, name))})`, '31')}`);
      count++;
    }
    if (!count) console.log(`  ${color('No installed skills found.', '33')}`);
  }
  if (compactMissing && existingDestinations === 0) {
    console.log(`\n${color('No skills directories found in this scope.', '33')}`);
  }
}

async function status(args) {
  if (args.includes('--help') && args.length === 1) {
    process.stdout.write(usage());
    return;
  }
  if (args.length) {
    if (args.length !== 2 || args[0] !== '--dest' || !args[1].trim() || args[1].startsWith('--')) {
      throw new Error('Usage: agent-skills status [--dest <directory>]');
    }
    reportStatus([path.resolve(args[1])]);
    return;
  }
  if (!process.stdin.isTTY || !process.stdout.isTTY) {
    throw new Error('Status requires a terminal to choose a scope; use status --dest <directory> for automation');
  }
  const rl = readline.createInterface({ input: process.stdin, terminal: false });
  try {
    const answers = rl[Symbol.asyncIterator]();
    console.log('\nInstallation scope\n  1. Current project\n  2. Personal (home directory)\n  3. Both\n  4. Custom destination');
    let choice;
    for (;;) {
      process.stdout.write('Choose a number: ');
      const answer = await answers.next();
      if (answer.done) throw new Error('Input closed; status cancelled');
      choice = answer.value.trim();
      if (/^[1-4]$/.test(choice)) break;
      console.log('Enter a number from 1 to 4.');
    }
    if (choice === '4') {
      process.stdout.write('Destination directory (absolute or relative to the current directory): ');
      const answer = await answers.next();
      if (answer.done) throw new Error('Input closed; status cancelled');
      const dest = answer.value.trim();
      if (!dest) throw new Error('Destination must not be empty');
      reportStatus([path.resolve(dest)]);
    } else {
      const projectDirs = ['.agents', '.github', '.claude', '.kiro', '.cline', '.opencode', '.gemini', '.cursor', '.windsurf'];
      const personalDirs = ['.agents', '.copilot', '.claude', '.kiro', '.cline', '.config/opencode', '.gemini', '.cursor', '.codeium/windsurf'];
      const destinations = [];
      if (choice !== '2') destinations.push(...projectDirs.map(dir => path.resolve(process.cwd(), dir, 'skills')));
      if (choice !== '1') destinations.push(...personalDirs.map(dir => path.resolve(os.homedir(), dir, 'skills')));
      reportStatus([...new Set(destinations)], { compactMissing: true });
    }
  } finally {
    rl.close();
  }
}

async function wizard(updateOnly = false) {
  if (!process.stdin.isTTY || !process.stdout.isTTY) {
    throw new Error('Interactive mode requires a terminal; use --dest <directory> [--skill <name>] [--update] for automation');
  }
  const rl = readline.createInterface({ input: process.stdin, terminal: false });
  const answers = rl[Symbol.asyncIterator]();
  const ask = async prompt => {
    process.stdout.write(prompt);
    const answer = await answers.next();
    if (answer.done) throw new Error('Input closed; installation cancelled');
    return answer.value.trim();
  };
  const choose = async (label, choices) => {
    console.log(`\n${color(label, '1;36')}`);
    choices.forEach((choice, i) => console.log(`  ${color(`${i + 1}.`, '36')} ${choice}`));
    for (;;) {
      const answer = await ask('Choose a number: ');
      const index = Number(answer) - 1;
      if (/^[1-9]\d*$/.test(answer) && index < choices.length) return index;
      console.log(`Enter a number from 1 to ${choices.length}.`);
    }
  };
  try {
    console.log(color('Agent skills installation wizard (offline)', '1;36'));
    const scope = await choose('Installation scope', ['Current project', 'Personal (home directory)']);
    const assistant = await choose('Assistant skills directory', [
      'Shared Agent Skills (.agents/skills): Copilot, OpenCode, Codex, Gemini, Cursor, Windsurf',
      'Claude Code (.claude/skills)',
      'Kiro (.kiro/skills)',
      'Cline (.cline/skills)',
      'Custom destination',
      'All four listed directories (may cause duplicate discovery)',
    ]);
    const directories = ['.agents', '.claude', '.kiro', '.cline'];
    let destinations;
    if (assistant === 4) {
      const dest = await ask('Destination directory (absolute or relative to the current directory): ');
      if (!dest) throw new Error('Destination must not be empty');
      destinations = [path.resolve(dest)];
    } else {
      const base = scope === 0 ? process.cwd() : os.homedir();
      destinations = (assistant === 5 ? directories : [directories[assistant]])
        .map(directory => path.resolve(base, directory, 'skills'));
      if (assistant === 5) console.log(color('Some assistants search multiple directories and may report duplicate skills.', '33'));
    }
    let names = bundledSkills();
    if (!names.length) throw new Error('No bundled skills found');
    if (updateOnly) {
      names = names.filter(name => destinations.some(dest => targetExists(path.join(dest, name))));
      if (!names.length) throw new Error(`No installed bundled skills found in ${destinations.join(', ')}`);
    }
    const selection = await choose(updateOnly ? 'Installed skills to update' : 'Skills to install', [
      updateOnly ? 'All installed bundled skills' : 'All bundled skills', ...names,
    ]);
    const skill = selection === 0 ? null : names[selection - 1];
    const selected = skill ? [skill] : names;
    const plans = destinations.map(dest => ({
      options: { dest, skill, update: false, updateOnly },
      names: updateOnly ? selected.filter(name => targetExists(path.join(dest, name))) : selected,
    })).filter(plan => plan.names.length);
    for (const plan of plans) plan.options.update = preview(plan.options, plan.names);
    const confirmed = await ask('Apply these changes? [y/N]: ');
    if (!/^y(?:es)?$/i.test(confirmed)) {
      console.log('Installation cancelled; no files changed.');
      return;
    }
    const completed = [];
    for (const plan of plans) {
      try {
        completed.push(install(plan.options));
      } catch (error) {
        if (completed.length) throw new Error(`${error.message}; completed destinations: ${completed.map(result => result.destination).join(', ')}`);
        throw error;
      }
    }
    console.log(`\n${color('Installation summary', '1;36')}`);
    for (const result of completed) {
      console.log(`  ${result.destination}`);
      for (const item of result.skills) {
        const bundled = version(path.join(source, item.name));
        if (item.updated && item.oldVersion && item.oldVersion !== bundled) {
          console.log(`    Updated ${item.name} (${item.oldVersion} -> ${bundled})`);
        } else if (item.updated) {
          console.log(`    Updated ${item.name} (${bundled}, unchanged)`);
        } else {
          console.log(`    Installed ${item.name} (${bundled})`);
        }
      }
    }
    const count = completed.reduce((total, result) => total + result.skills.length, 0);
    console.log(`Completed ${count} skill ${count === 1 ? 'copy' : 'copies'} across ${completed.length} ${completed.length === 1 ? 'destination' : 'destinations'}.`);
  } finally {
    rl.close();
  }
}

function install(options, showPreview = false) {
  const names = bundledSkills();
  let selected = options.skill ? names.filter(name => name === options.skill) : names;
  if (!selected.length) throw new Error(options.skill ? `Unknown skill: ${options.skill}` : 'No bundled skills found');
  if (options.updateOnly) {
    selected = selected.filter(name => targetExists(path.join(options.dest, name)));
    if (!selected.length) throw new Error(`No installed bundled skills found in ${path.resolve(options.dest)}`);
    options.update = true;
    if (showPreview) preview(options, selected);
  }

  const dest = path.resolve(options.dest);
  if (dest === source || dest.startsWith(`${source}${path.sep}`)) {
    throw new Error('Destination cannot be inside the bundled skills directory');
  }
  fs.mkdirSync(dest, { recursive: true });
  const realDest = fs.realpathSync(dest);
  const realSource = fs.realpathSync(source);
  if (realDest === realSource || realDest.startsWith(`${realSource}${path.sep}`)) {
    throw new Error('Destination cannot be inside the bundled skills directory');
  }
  for (const name of selected) {
    const target = path.join(realDest, name);
    const exists = targetExists(target);
    if (exists && (!options.update || !owned(target, name))) {
      throw new Error(`Protected existing skill: ${target}; use --update only for this project's matching skills`);
    }
  }

  const staging = fs.mkdtempSync(path.join(realDest, '.agent-skills-install-'));
  const installed = [];
  let success = false;
  let rollbackFailed = false;
  try {
    for (const name of selected) fs.cpSync(path.join(source, name), path.join(staging, `new-${name}`), { recursive: true });
    for (const name of selected) {
      const target = path.join(realDest, name);
      const backup = path.join(staging, `old-${name}`);
      const existed = fs.existsSync(target);
      const oldVersion = existed ? version(target) : null;
      if (existed) fs.renameSync(target, backup);
      const item = { target, backup, existed, oldVersion, placed: false };
      installed.push(item);
      fs.renameSync(path.join(staging, `new-${name}`), target);
      item.placed = true;
    }
    success = true;
  } catch (error) {
    for (const item of installed.reverse()) {
      try {
        if (item.placed) fs.rmSync(item.target, { recursive: true });
        if (item.existed) fs.renameSync(item.backup, item.target);
      } catch (restoreError) {
        rollbackFailed = true;
        throw new Error(`${error.message}; rollback failed: ${restoreError.message}; backups retained in ${staging}`);
      }
    }
    throw error;
  } finally {
    if (success || !rollbackFailed) {
      fs.rmSync(staging, { recursive: true, force: true });
    }
  }
  for (const item of installed) {
    const name = path.basename(item.target);
    const bundled = version(path.join(source, name));
    if (item.existed && item.oldVersion && item.oldVersion !== bundled) {
      console.log(`Updated ${name} from ${item.oldVersion} to ${bundled} in ${realDest}`);
    } else if (item.existed) {
      console.log(`Updated ${name} to ${bundled} in ${realDest}`);
    } else {
      console.log(`Installed ${name} in ${realDest}`);
    }
  }
  return {
    destination: realDest,
    skills: installed.map(item => ({
      name: path.basename(item.target),
      updated: item.existed,
      oldVersion: item.oldVersion,
    })),
  };
}

async function main() {
  const args = process.argv.slice(2);
  if (args[0] === 'status') return status(args.slice(1));
  const command = ['install', 'update'].includes(args[0]) ? args.shift() : 'install';
  if (!args.length) return wizard(command === 'update');
  const options = parseArgs(args);
  if (options.help) process.stdout.write(usage());
  else install({ ...options, updateOnly: command === 'update' }, command === 'update');
}

main().catch(error => {
  console.error(`agent-skills-local: ${error.message}`);
  process.exitCode = 1;
});
