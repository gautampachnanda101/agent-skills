#!/usr/bin/env node
'use strict';

const fs = require('node:fs');
const path = require('node:path');

const source = path.resolve(__dirname, '../skills');

function usage() {
  return `Usage: agent-skills-local --dest <directory> [--skill <name>] [--update]

Install the skill directories bundled in this checkout or package. By default
all skills are installed; --skill selects one. Existing destinations are
protected. --update replaces only directories identifying this project's
author and the matching skill name. No network access or publishing is used.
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

function install(options) {
  const names = fs.readdirSync(source, { withFileTypes: true })
    .filter(entry => entry.isDirectory() && fs.existsSync(path.join(source, entry.name, 'SKILL.md')))
    .map(entry => entry.name).sort();
  const selected = options.skill ? names.filter(name => name === options.skill) : names;
  if (!selected.length) throw new Error(options.skill ? `Unknown skill: ${options.skill}` : 'No bundled skills found');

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
    let exists = false;
    try { fs.lstatSync(target); exists = true; } catch (error) {
      if (error.code !== 'ENOENT') throw error;
    }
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
      if (existed) fs.renameSync(target, backup);
      const item = { target, backup, existed, placed: false };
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
  for (const name of selected) console.log(`Installed ${name} in ${realDest}`);
}

try {
  const options = parseArgs(process.argv.slice(2));
  if (options.help) process.stdout.write(usage());
  else install(options);
} catch (error) {
  console.error(`agent-skills-local: ${error.message}`);
  process.exitCode = 1;
}
