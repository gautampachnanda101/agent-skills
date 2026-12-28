#!/usr/bin/env node
/**
 * Runs one harness check read-only, for a timer to call, and writes its report
 * to a fixed place. Anything that can run a command on a schedule can run it:
 * a CI schedule, cron, a systemd or launchd timer, an assistant's scheduler,
 * or a person. It depends on no assistant.
 *
 * The check must be a file in harness/checks/ whose `runs` includes
 * `scheduled`, with a command that passes the same allow-list as
 * check-harness.mjs (`node <script in this repository>`, no shell). The command
 * runs without a shell, with a timeout. Placeholders such as {file} must be
 * given with --set name=value, and a value may not start with "-" or leave
 * the repository.
 *
 * The only file written is harness/reports/<check>.md. It holds the check's
 * name, its exit code and the start of its output, and no date, so the same
 * result gives the same report.
 *
 * Exit codes: 0 no blocking finding; 1 the check found something and its
 * severity is error; 2 the check could not run (wrong name, not scheduled,
 * command not allowed, missing value, timeout).
 *
 * Usage:
 *   node scripts/run-scheduled-check.mjs [--root DIR] [--set name=value]... <check>
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { commandProblem } from './check-harness.mjs';
import { readHarnessFile } from './harness-lib.mjs';

const MAX_OUTPUT = 4000;

function substitute(command, values) {
  const missing = [];
  const resolved = String(command).replace(/\{([a-z][a-z0-9-]*)\}/g, (_, name) => {
    if (!(name in values)) { missing.push(name); return ''; }
    return values[name];
  });
  return { resolved, missing };
}

function unsafeValue(values, root) {
  const bad = ([, value]) => /\s/.test(value) || value.startsWith('-') || path.relative(root, path.resolve(root, value)).startsWith('..');
  return Object.entries(values).find(bad)?.[0] ?? null;
}

function outcome(status, blocking) {
  if (status === 0) return 'no finding';
  return blocking ? 'blocking finding' : 'finding (warning)';
}

export function run({ check, root = process.cwd(), values = {} }) {
  const file = path.join(root, 'harness', 'checks', `${check}.md`);
  if (!/^[a-z][a-z0-9-]*$/.test(check)) return { code: 2, message: `"${check}" is not a check name` };
  const read = readHarnessFile(file);
  if (read.error) return { code: 2, message: `check "${check}": ${read.error}` };
  const { command, severity, timeout_seconds: timeout, runs } = read.data;
  if (!Array.isArray(runs) || !runs.includes('scheduled')) return { code: 2, message: `check "${check}" is not marked to run on a schedule` };
  const { resolved, missing } = substitute(command, values);
  if (missing.length > 0) return { code: 2, message: `check "${check}" needs --set ${missing.join(', --set ')}` };
  const unsafe = unsafeValue(values, root);
  if (unsafe !== null) return { code: 2, message: `value for ${unsafe} must not contain spaces, start with "-" or leave the repository` };
  const problem = commandProblem(resolved, root);
  if (problem) return { code: 2, message: `check "${check}" command ${problem}` };
  const [, ...args] = resolved.trim().split(/\s+/);
  const result = spawnSync(process.execPath, args, { cwd: root, encoding: 'utf8', timeout: (Number.isInteger(timeout) ? timeout : 60) * 1000, shell: false });
  if (result.error) return { code: 2, message: `check "${check}" could not run: ${result.error.code ?? result.error.message}` };
  const output = `${result.stdout ?? ''}${result.stderr ?? ''}`.trim().slice(0, MAX_OUTPUT);
  const blocking = result.status !== 0 && severity === 'error';
  const report = [`# Scheduled check: ${check}`, '', `- Exit code: ${result.status}`, `- Severity: ${severity}`,
    `- Result: ${outcome(result.status, blocking)}`, '', '```text', output, '```', ''].join('\n');
  const dir = path.join(root, 'harness', 'reports');
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, `${check}.md`), report);
  return { code: blocking ? 1 : 0, message: `${check}: ${result.status === 0 ? 'no finding' : 'finding'}; report in harness/reports/${check}.md` };
}

function main(argv) {
  const values = {};
  let root = process.cwd();
  let check = null;
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--root') root = path.resolve(argv[++i] ?? '');
    else if (argv[i] === '--set') {
      const [name, ...rest] = (argv[++i] ?? '').split('=');
      if (!name || rest.length === 0) { console.error('--set needs name=value'); return 2; }
      values[name] = rest.join('=');
    } else if (check === null && !argv[i].startsWith('--')) check = argv[i];
    else { console.error(`Unexpected argument: ${argv[i]}`); return 2; }
  }
  if (check === null) { console.error('Usage: run-scheduled-check.mjs [--root DIR] [--set name=value]... <check>'); return 2; }
  const result = run({ check, root, values });
  (result.code === 2 ? console.error : console.log)(result.message);
  return result.code;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) process.exit(main(process.argv.slice(2)));
