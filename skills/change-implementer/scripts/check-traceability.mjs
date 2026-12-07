#!/usr/bin/env node
/**
 * Checks the links from a specification to its change plan, test plan, and
 * change, whatever wrote them. Each file is recognised by its content:
 *   - a specification defines acceptance criteria (AC-1, ...) under an
 *     "Acceptance criteria" heading
 *   - a change plan has a task table with Task and Files columns
 *   - a test plan has a table with a Criterion column
 * and, with --change, a commit message or pull-request description.
 *
 * Rules, for the files given:
 *   - every criterion in the specification is covered by a plan task's
 *     Check cell, and by a test in the test plan
 *   - the plan and the test plan name no criterion the specification lacks
 *   - the change names a plan step that exists (Plan-Step: <plan>#<n>) and
 *     no criterion the specification lacks
 *
 * Usage: node check-traceability.mjs [--json] [--change <file | ->] <file...>
 * Exits 1 on any problem, 2 on bad usage. Zero dependencies.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const AC = /\bAC-\d+\b/g;

function cells(row) {
  return row.trim().replace(/^\||\|$/g, '').split('|').map(cell => cell.trim());
}

function tables(text) {
  const found = [];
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
    found.push({ header, row });
  }
  return found;
}

function criteriaSection(text) {
  const start = /^##\s+acceptance criteria\b.*$/im.exec(text);
  if (!start) return null;
  const rest = text.slice(start.index + start[0].length);
  const end = /^##\s/m.exec(rest);
  return end ? rest.slice(0, end.index) : rest;
}

export function classify(text) {
  if (criteriaSection(text) !== null) return 'spec';
  const rows = tables(text);
  const has = name => rows.some(({ header }) => header.some(cell => name.test(cell)));
  if (has(/^(task|#|step)/) && has(/^files?/)) return 'plan';
  if (has(/^(criterion|criteria|ac|acceptance)/)) return 'tests';
  return null;
}

export function planTasks(text) {
  return tables(text)
    .filter(({ header }) => header.some(cell => /^(task|#|step)/.test(cell)) && header.some(cell => /^files?/.test(cell)))
    .map(({ header, row }) => {
      const at = name => header.findIndex(cell => name.test(cell));
      return { id: (/\d+/.exec(row[at(/^(task|#|step)/)] ?? '') ?? [''])[0], criteria: (row[at(/^(check|verify|test)/)] ?? '').match(AC) ?? [] };
    });
}

export function testCriteria(text) {
  return tables(text)
    .filter(({ header }) => header.some(cell => /^(criterion|criteria|ac|acceptance)/.test(cell)))
    .flatMap(({ header, row }) => row[header.findIndex(cell => /^(criterion|criteria|ac|acceptance)/.test(cell))].match(AC) ?? []);
}

export function checkTraceability({ spec, plan, tests, change }) {
  const problems = [];
  const wanted = spec ? [...new Set(criteriaSection(spec).match(AC) ?? [])] : null;
  const unknown = (where, ids) => {
    if (!wanted) return;
    for (const id of new Set(ids)) {
      if (!wanted.includes(id)) problems.push({ rule: 'dangling', message: `${where} names ${id}, which the specification does not define` });
    }
  };
  const tasks = plan ? planTasks(plan) : null;
  if (tasks) {
    unknown('the plan', tasks.flatMap(task => task.criteria));
    for (const id of wanted ?? []) {
      if (!tasks.some(task => task.criteria.includes(id))) problems.push({ rule: 'plan', message: `${id} is covered by no plan task's Check` });
    }
  }
  if (tests) {
    const covered = testCriteria(tests);
    unknown('the test plan', covered);
    for (const id of wanted ?? []) {
      if (!covered.includes(id)) problems.push({ rule: 'tests', message: `${id} has no test in the test plan` });
    }
  }
  if (change !== undefined) {
    const step = /^Plan-Step:\s*(\S+?)#(\d+)\s*$/m.exec(change);
    if (!step) problems.push({ rule: 'change', message: 'the change names no plan step; add a "Plan-Step: <plan.md>#<n>" line' });
    else if (tasks && !tasks.some(task => task.id === step[2])) problems.push({ rule: 'change', message: `the change names step ${step[2]}, which the plan does not have` });
    unknown('the change', change.match(AC) ?? []);
  }
  return problems;
}

function main() {
  const args = process.argv.slice(2);
  const json = args.includes('--json');
  const changeAt = args.indexOf('--change');
  const changeFile = changeAt === -1 ? undefined : args[changeAt + 1];
  const files = args.filter((arg, i) => !arg.startsWith('--') && !(changeAt !== -1 && i === changeAt + 1));
  const usage = 'Usage: node check-traceability.mjs [--json] [--change <file | ->] <file...>';
  if ((changeAt !== -1 && !changeFile) || !files.length) {
    console.error(usage);
    process.exit(2);
  }
  const read = file => {
    try {
      return fs.readFileSync(file === '-' ? 0 : file, 'utf8');
    } catch (error) {
      console.error(`check-traceability: cannot read ${file}: ${error.code ?? error.message}`);
      process.exit(2);
    }
  };
  const inputs = {};
  for (const file of files) {
    const text = read(file);
    const kind = classify(text);
    if (!kind) {
      console.error(`check-traceability: ${file} is not a specification, change plan, or test plan`);
      process.exit(2);
    }
    if (inputs[kind]) {
      console.error(`check-traceability: two files look like a ${kind}: ${inputs[kind].file} and ${file}`);
      process.exit(2);
    }
    inputs[kind] = { file, text };
  }
  const problems = checkTraceability({
    spec: inputs.spec?.text, plan: inputs.plan?.text, tests: inputs.tests?.text,
    change: changeFile === undefined ? undefined : read(changeFile),
  });
  if (json) console.log(JSON.stringify({ files: Object.fromEntries(Object.entries(inputs).map(([k, v]) => [k, v.file])), problems }, null, 2));
  else {
    for (const p of problems) console.log(`${p.rule}: ${p.message}`);
    const seen = Object.entries(inputs).map(([kind, { file }]) => `${kind} ${path.basename(file)}`).join(', ');
    console.log(`Checked ${seen}${changeFile !== undefined ? ', and the change' : ''}: ${problems.length} problem(s).`);
  }
  process.exit(problems.length ? 1 : 0);
}

// Compare real paths, so a symlinked or space-containing path still runs.
if (process.argv[1] && fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url))) main();
