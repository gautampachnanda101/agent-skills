#!/usr/bin/env node
/**
 * Checks the harness files: workflows, tracks, checks and loops.
 *
 * Fails when:
 *   - a file has no readable front matter or lacks a required field
 *   - a stage has no skill and no gate (a manual step needs a gate), repeats
 *     an id, names an unknown check, or has a bad `baseline` gate name
 *   - a track names a missing workflow, skips or requires an unknown stage,
 *     or skips a stage that carries a baseline gate, unless the track lists a
 *     relaxation whose decision record is Accepted, names the gate and this
 *     track, cites a gate report, is signed, and has not expired
 *   - a relaxation names a gate that never accepts one (secrets and personal
 *     data, production through reviewed code, the merge gate, the security gates)
 *   - a check names a command that does not exist, uses a shell operator, or
 *     reaches outside the repository
 *   - a loop has no round limit or a limit outside 1 to 10
 *
 * Usage:
 *   node scripts/check-harness.mjs [--root DIR] [--harness DIR] [--today YYYY-MM-DD]
 * `--root` is the repository (default: the current folder); `--harness` is
 * the harness folder (default: <root>/harness). Exits 1 when a check fails.
 * `--today` exists for tests; otherwise the date is read once, only to judge
 * whether a relaxation has expired, and is never written anywhere.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateWorkflow } from './check-workflows.mjs';
import {
  BASELINE_GATES, LOOPS, NEVER_RELAXED, RUNS, isoDate, listMarkdown, listWorkflows, readHarnessFile,
} from './harness-lib.mjs';

const ID = /^[a-z][a-z0-9-]*$/;
const SHELL_OPERATORS = /[;|&<>`$\n]|\$\(/;
const asList = v => (Array.isArray(v) ? v : []);

function required(problems, file, data, fields) {
  for (const field of fields) {
    if (data[field] === undefined || data[field] === null || data[field] === '') problems.push(`${file}: missing "${field}"`);
  }
}

function load(dir, problems, root) {
  const out = [];
  for (const file of listMarkdown(dir)) {
    const read = readHarnessFile(file);
    const name = path.relative(root, file);
    if (read.error) { problems.push(`${name}: ${read.error}`); continue; }
    const stem = path.basename(file, '.md');
    if (read.data.name !== stem) problems.push(`${name}: name "${read.data.name}" must match the file name "${stem}"`);
    out.push({ ...read, name, stem });
  }
  return out;
}

export function commandProblem(command, root) {
  if (SHELL_OPERATORS.test(command)) return 'uses a shell operator; a check is one command with arguments';
  const [program, script] = command.trim().split(/\s+/);
  if (program !== 'node') return `starts with "${program}"; only "node <script>" is allowed`;
  if (!script || script.startsWith('-') || script.startsWith('{')) return 'does not name a script';
  const target = path.resolve(root, script);
  if (path.relative(root, target).startsWith('..')) return `script "${script}" is outside the repository`;
  if (!fs.existsSync(target)) return `script "${script}" does not exist`;
  return null;
}

function checkOneCheck(f, problems, root) {
  required(problems, f.name, f.data, ['name', 'command', 'severity']);
  if (f.data.severity && !['error', 'warning'].includes(f.data.severity)) problems.push(`${f.name}: severity must be error or warning`);
  for (const run of asList(f.data.runs)) {
    if (!RUNS.includes(run)) problems.push(`${f.name}: unknown run time "${run}" (use ${RUNS.join(', ')})`);
  }
  const timeout = f.data.timeout_seconds;
  if (timeout !== undefined && !(Number.isInteger(timeout) && timeout > 0)) {
    problems.push(`${f.name}: timeout_seconds must be a positive whole number`);
  }
  const why = typeof f.data.command === 'string' ? commandProblem(f.data.command, root) : null;
  if (why) problems.push(`${f.name}: command ${why}`);
}

function checkChecks(files, problems, root) {
  const names = new Set();
  for (const f of files) {
    names.add(f.stem);
    checkOneCheck(f, problems, root);
  }
  return names;
}

// The workflow's own rules (personas, skills, reads and writes, an independent
// reviewer) belong to decision 0014 and are checked by check-workflows.mjs.
// This adds only the fields the harness puts on a stage.
function checkStageExtras(f, stage, checkNames, problems) {
  const id = stage?.id;
  if (typeof id !== 'string' || !ID.test(id)) problems.push(`${f.name}: a stage needs a lower-case id`);
  if (stage?.reviewer && stage.reviewer !== 'not-author') problems.push(`${f.name}: stage "${id}" reviewer must be "not-author"`);
  for (const c of asList(stage?.checks)) {
    if (!checkNames.has(c)) problems.push(`${f.name}: stage "${id}" names check "${c}", which has no file in checks/`);
  }
  for (const gate of asList(stage?.baseline)) {
    if (!BASELINE_GATES.includes(gate)) problems.push(`${f.name}: stage "${id}" names unknown baseline gate "${gate}"`);
  }
}

function checkWorkflow(f, checkNames, problems, root) {
  if (f.error) { problems.push(`${f.name}: ${f.error}`); return; }
  if (f.data?.name !== f.stem) problems.push(`${f.name}: name "${f.data?.name}" must match the file name "${f.stem}"`);
  const dirs = [path.join(root, 'docs', 'personas'), path.join(root, 'skills')];
  for (const why of validateWorkflow(f.data, ...dirs)) problems.push(`${f.name}: ${why}`);
  for (const stage of asList(f.data?.stages)) checkStageExtras(f, stage, checkNames, problems);
}

function loadWorkflows(root) {
  return listWorkflows(root).map(w => ({ ...w, name: path.relative(root, w.file) }));
}

function recordField(text, label) {
  const m = new RegExp(String.raw`\*\*${label}:\*\*\s*(.+)`, 'i').exec(text);
  return m ? m[1].trim() : null;
}

function relaxationProblem(relax, trackName, root, today) {
  const { gate, record } = relax ?? {};
  if (!BASELINE_GATES.includes(gate)) return `relaxation names unknown gate "${gate}"`;
  if (NEVER_RELAXED.includes(gate)) return `gate "${gate}" never accepts a relaxation`;
  if (typeof record !== 'string' || !fs.existsSync(path.resolve(root, record))) return `relaxation for "${gate}" has no decision record at "${record}"`;
  const text = fs.readFileSync(path.resolve(root, record), 'utf8');
  const status = recordField(text, 'Status');
  if (status !== 'Accepted') return `relaxation record ${record} is "${status}", not Accepted`;
  if (recordField(text, 'Gate') !== gate) return `relaxation record ${record} does not name the gate "${gate}"`;
  if (recordField(text, 'Track') !== trackName) return `relaxation record ${record} is not scoped to the track "${trackName}"`;
  const report = recordField(text, 'Report');
  if (!report || !fs.existsSync(path.resolve(root, report))) return `relaxation record ${record} cites no gate report that exists`;
  if (!recordField(text, 'Accepted by')) return `relaxation record ${record} is not signed by the code owner`;
  const expires = recordField(text, 'Expires');
  if (!expires || !/^\d{4}-\d{2}-\d{2}$/.test(expires)) return `relaxation record ${record} has no expiry date`;
  if (expires < today) return `relaxation record ${record} expired on ${expires}`;
  return null;
}

function relaxedGates(f, root, today, problems) {
  const relaxed = new Set();
  for (const relax of asList(f.data.relax)) {
    const why = relaxationProblem(relax, f.data.name, root, today);
    if (why) problems.push(`${f.name}: ${why}`); else relaxed.add(relax.gate);
  }
  return relaxed;
}

function checkSkips(f, stages, relaxed, problems) {
  for (const id of asList(f.data.skip)) {
    const stage = stages.get(id);
    if (!stage) { problems.push(`${f.name}: skips "${id}", which is not a stage of ${f.data.workflow}`); continue; }
    for (const gate of asList(stage.baseline)) {
      if (!relaxed.has(gate)) problems.push(`${f.name}: skips "${id}", which carries the baseline gate "${gate}"`);
    }
  }
}

function checkTrack(f, workflows, problems, root, today) {
  required(problems, f.name, f.data, ['name', 'description', 'workflow']);
  const workflow = workflows.find(w => w.stem === f.data.workflow);
  if (f.data.workflow && !workflow) { problems.push(`${f.name}: workflow "${f.data.workflow}" has no file in workflows/`); return; }
  const stages = new Map(asList(workflow?.data?.stages).map(s => [s?.id, s]));
  if (f.data.gates !== undefined) problems.push(`${f.name}: "gates" are set by the workflow's stages; remove it`);
  checkSkips(f, stages, relaxedGates(f, root, today, problems), problems);
  for (const id of asList(f.data.require)) {
    if (!stages.has(id)) problems.push(`${f.name}: requires "${id}", which is not a stage of ${f.data.workflow}`);
  }
  checkRounds(f.name, f.data.loops, problems);
}

function checkRounds(name, loops, problems) {
  for (const [loop, limit] of Object.entries(loops ?? {})) {
    if (!LOOPS.includes(loop)) { problems.push(`${name}: unknown loop "${loop}"`); continue; }
    const rounds = limit?.rounds;
    if (!(Number.isInteger(rounds) && rounds >= 1 && rounds <= 10)) problems.push(`${name}: loop "${loop}" needs rounds from 1 to 10`);
  }
}

export function check({ root = process.cwd(), harness = path.join(root, 'harness'), today = isoDate(new Date()) } = {}) {
  const problems = [];
  if (!fs.existsSync(harness)) return [`${path.relative(root, harness) || harness}: no harness folder`];
  const checks = load(path.join(harness, 'checks'), problems, root);
  const workflows = loadWorkflows(root);
  const tracks = load(path.join(harness, 'tracks'), problems, root);
  const loops = load(path.join(harness, 'loops'), problems, root);
  const checkNames = checkChecks(checks, problems, root);
  workflows.forEach(w => checkWorkflow(w, checkNames, problems, root));
  tracks.forEach(t => checkTrack(t, workflows, problems, root, today));
  for (const l of loops) {
    if (!LOOPS.includes(l.data.name)) problems.push(`${l.name}: unknown loop "${l.data.name}"`);
    checkRounds(l.name, { [l.data.name]: { rounds: l.data.rounds } }, problems);
  }
  if (workflows.length === 0) problems.push('docs/workflows: no workflow files');
  return problems;
}

function main(argv) {
  const opts = {};
  for (let i = 0; i < argv.length; i += 2) {
    const flag = argv[i];
    if (!['--root', '--harness', '--today'].includes(flag) || argv[i + 1] === undefined) {
      console.error('Usage: check-harness.mjs [--root DIR] [--harness DIR] [--today YYYY-MM-DD]');
      return 2;
    }
    opts[flag.slice(2)] = argv[i + 1];
  }
  if (opts.root) opts.root = path.resolve(opts.root);
  if (opts.harness) opts.harness = path.resolve(opts.harness);
  const problems = check(opts);
  if (problems.length === 0) { console.log('Harness: 0 problem(s).'); return 0; }
  problems.forEach(p => console.log(`- ${p}`));
  console.log(`Harness: ${problems.length} problem(s).`);
  return 1;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) process.exit(main(process.argv.slice(2)));
