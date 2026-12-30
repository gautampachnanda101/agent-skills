#!/usr/bin/env node
/**
 * Checks that a change stays inside its change-plan step, whatever wrote it:
 *   - the step exists in the plan's task table
 *   - every changed file is named in the step's Files or Check cells, or is
 *     a test file
 *   - at least one test file changes, so the step started from a test, and
 *     no test file only loses lines
 *   - the changed lines fit the step's size: S up to 150, M up to 400, or
 *     the stated number of lines plus a quarter
 *
 * Usage:
 *   node check-step.mjs --plan <plan.md> --step <n> --git <ref>
 *   node check-step.mjs --plan <plan.md> --step <n> <change.diff | ->
 *   node check-step.mjs --message <commit-msg-file>
 * The first form runs `git diff <ref>` itself (for example `--git HEAD`),
 * so it needs no pipe, redirect, or temporary file.
 * The second form is for a commit-msg hook: it reads a
 * "Plan-Step: <plan.md>#<n>" trailer and checks the staged diff. A commit
 * without the trailer is not a plan step and is not checked.
 * Exits 1 on any problem, 2 on bad usage. Zero dependencies.
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const SIZE = { s: 150, m: 400 };
const TEST_FILE = /(^|\/)(tests?|__tests__|specs?)\/|\.(test|spec)\.[cm]?[jt]sx?$|_test\.(go|py)$|(^|\/)test_[^/]+\.py$|Tests?\.(cs|java|kt)$|_spec\.rb$/i;

function cells(row) {
  return row.trim().replace(/^\||\|$/g, '').split('|').map(cell => cell.trim());
}

export function planSteps(text) {
  const steps = [];
  let header = null;
  for (const line of text.split('\n')) {
    if (!line.trim().startsWith('|')) {
      header = null;
      continue;
    }
    const row = cells(line);
    if (!header) {
      header = row.map(cell => cell.replace(/[`*_]/g, '').toLowerCase());
      continue;
    }
    if (row.every(cell => /^:?-+:?$/.test(cell))) continue;
    const col = name => header.findIndex(cell => name.test(cell));
    if (col(/^(task|#|step)/) === -1 || col(/^files?/) === -1) continue;
    const get = name => (col(name) === -1 ? '' : row[col(name)] ?? '');
    steps.push({ id: (/\d+/.exec(get(/^(task|#|step)/)) ?? [''])[0], files: get(/^files?/), check: get(/^(check|verify|test)/), size: get(/^size/) });
  }
  return steps;
}

function expand(entry) {
  const brace = /\{([^{}]+)\}/.exec(entry);
  if (!brace) return [entry];
  return brace[1].split(',').flatMap(part => expand(entry.replace(brace[0], part.trim())));
}

export function allowedPaths(step) {
  const text = `${step.files} ${step.check}`;
  const quoted = [...text.matchAll(/`([^`]+)`/g)].map(match => match[1]);
  const bare = text.replace(/`[^`]*`/g, ' ').split(/[\s,;]+/);
  return [...quoted, ...bare]
    .map(entry => entry.trim().replace(/^\.\//, '').replace(/[.,;:]+$/, ''))
    .filter(entry => /[/.]/.test(entry) && !/\s/.test(entry))
    .flatMap(expand);
}

function matches(file, entry) {
  if (file === entry) return true;
  if (entry.includes('*')) {
    const pattern = entry.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*\*\/?/g, '\u0000').replace(/\*/g, '[^/]*').replace(/\u0000/g, '.*');
    return new RegExp(`^${pattern}$`).test(file);
  }
  // A folder entry, such as src/export/ or skills/change-implementer, covers what is inside it.
  if (entry.endsWith('/') || !/\.[^/]+$/.test(entry)) return file.startsWith(entry.replace(/\/?$/, '/'));
  return false;
}

export function changedFiles(diff) {
  const files = [];
  let current = null;
  for (const line of diff.split('\n')) {
    const header = /^diff --git a\/(.+?) b\/(.+)$/.exec(line);
    if (header) {
      current = { path: header[2], added: 0, removed: 0 };
      files.push(current);
      continue;
    }
    if (!current || line.startsWith('+++') || line.startsWith('---')) continue;
    if (line.startsWith('+')) current.added++;
    else if (line.startsWith('-')) current.removed++;
  }
  return files;
}

export function limit(size) {
  const lines = /(\d[\d,]*)\s*(?:lines?|loc)?/i.exec(size)?.[1];
  if (lines) return Math.ceil(Number(lines.replace(/,/g, '')) * 1.25);
  return SIZE[(/^\s*([SM])\b/i.exec(size)?.[1] ?? '').toLowerCase()] ?? null;
}

export function checkStep(diff, planText, stepId) {
  const step = planSteps(planText).find(s => s.id === String(stepId));
  if (!step) return [{ rule: 'step', message: `step ${stepId} is not in the plan's task table` }];
  const files = changedFiles(diff);
  if (!files.length) return [{ rule: 'diff', message: 'the change has no file diffs' }];
  const problems = [];
  const allowed = allowedPaths(step);
  for (const file of files) {
    if (!TEST_FILE.test(file.path) && !allowed.some(entry => matches(file.path, entry))) {
      problems.push({ rule: 'files', message: `${file.path} is outside step ${step.id}; change the plan before changing it` });
    }
  }
  const tests = files.filter(file => TEST_FILE.test(file.path));
  if (!tests.length) problems.push({ rule: 'test', message: `step ${step.id} changes no test file; write the failing test first` });
  for (const file of tests) {
    if (file.removed && !file.added) problems.push({ rule: 'test', message: `${file.path} only loses lines; a step does not weaken its tests` });
  }
  const max = limit(step.size);
  const changed = files.reduce((sum, file) => sum + file.added + file.removed, 0);
  if (max && changed > max) problems.push({ rule: 'size', message: `step ${step.id} changes ${changed} lines, over its size ${step.size} (${max}); split it` });
  return problems;
}

function fail(message) {
  console.error(`check-step: ${message}`);
  process.exit(2);
}

function read(file) {
  try {
    return fs.readFileSync(file === '-' ? 0 : file, 'utf8');
  } catch (error) {
    return fail(`cannot read ${file}: ${error.code ?? error.message}`);
  }
}

/** Runs `git diff` with these arguments in the current repository. */
function gitDiff(args) {
  try {
    // git comes from the user's PATH on purpose: this checker runs inside the
    // user's own repository, as their git hooks do, and must use their git.
    return execFileSync('git', ['diff', '--no-color', '--no-ext-diff', ...args], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }); // NOSONAR
  } catch (error) {
    return fail(`git diff ${args.join(' ')} failed: ${String(error.stderr ?? error.message).trim().split('\n')[0]}`);
  }
}

/** The plan, step, and diff for a commit-msg hook, or null when the commit is not a plan step. */
function fromMessage(positional) {
  if (positional.length !== 1) fail('Usage: node check-step.mjs --message <commit-msg-file>');
  const trailer = /^Plan-Step:\s*(\S+?)#(\d+)\s*$/m.exec(read(positional[0]));
  if (!trailer) return null;
  return { plan: trailer[1], step: trailer[2], diff: gitDiff(['--cached']) };
}

/** The plan, step, and diff named on the command line. */
function fromArguments(args, positional, value) {
  const plan = value('--plan');
  const step = value('--step');
  const usage = 'Usage: node check-step.mjs --plan <plan.md> --step <n> (--git <ref> | <change.diff | ->)';
  if (!args.includes('--git')) {
    if (!plan || !step || positional.length !== 1) fail(usage);
    return { plan, step, diff: read(positional[0]) };
  }
  const ref = value('--git');
  // A ref that starts with "-" would be read by git as an option.
  if (!plan || !step || !ref || ref.startsWith('-') || positional.length) fail(usage);
  return { plan, step, diff: gitDiff([ref, '--']) };
}

function main() {
  const args = process.argv.slice(2);
  const value = name => {
    const i = args.indexOf(name);
    return i === -1 ? undefined : args[i + 1];
  };
  const positional = args.filter((arg, i) => (!arg.startsWith('--') || arg === '-') && !['--plan', '--step', '--git'].includes(args[i - 1]));
  const target = args.includes('--message') ? fromMessage(positional) : fromArguments(args, positional, value);
  if (!target) {
    console.log('No Plan-Step trailer: not a plan step, not checked.');
    process.exit(0);
  }
  const { plan, step, diff } = target;
  const problems = checkStep(diff, read(plan), step);
  if (args.includes('--json')) console.log(JSON.stringify({ plan, step, problems }, null, 2));
  else {
    for (const p of problems) console.log(`${p.rule}: ${p.message}`);
    console.log(`Checked the change against ${plan} step ${step}: ${problems.length} problem(s).`);
  }
  process.exit(problems.length ? 1 : 0);
}

// Compare real paths, so a symlinked or space-containing path still runs.
if (process.argv[1] && fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url))) main();
