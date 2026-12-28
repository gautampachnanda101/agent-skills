#!/usr/bin/env node
/**
 * Reports, for each baseline gate, what the harness state files say about it:
 * how often it ran, how often it failed, how often a failure was a real
 * defect, and how long it took. This is the evidence a relaxation record must
 * cite; without a report there is nothing to relax a gate on.
 *
 * A gate entry in a state file looks like:
 *   baseline:
 *     - { gate: full-ci, status: failed, defect: true, minutes: 14 }
 *
 * The report is deterministic: it reads no clock and sorts by gate name.
 *
 * Usage:
 *   node scripts/report-gates.mjs [--json] <state.md>...
 */
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { BASELINE_GATES, readHarnessFile } from './harness-lib.mjs';

function addEntry(row, entry) {
  row.runs++;
  if (entry.status === 'failed') {
    row.failures++;
    if (entry.defect === true) row.defects++;
  }
  if (Number.isInteger(entry.minutes)) row.minutes += entry.minutes;
}

export function report(files) {
  const rows = new Map(BASELINE_GATES.map(g => [g, { gate: g, runs: 0, failures: 0, defects: 0, minutes: 0 }]));
  const problems = [];
  for (const file of files) {
    const read = readHarnessFile(file);
    if (read.error) { problems.push(`${path.basename(file)}: ${read.error}`); continue; }
    for (const entry of Array.isArray(read.data.baseline) ? read.data.baseline : []) {
      const row = rows.get(entry?.gate);
      if (!row) { problems.push(`${path.basename(file)}: unknown baseline gate "${entry?.gate}"`); continue; }
      addEntry(row, entry);
    }
  }
  const sorted = [...rows.values()].sort((a, b) => a.gate.localeCompare(b.gate));
  return { rows: sorted, files: files.length, problems };
}

export function toMarkdown({ rows, files }) {
  const lines = [`# Baseline gate report`, '', `State files read: ${files}`, '',
    '| Gate | Runs | Failures | Failures that were real defects | Minutes |', '| --- | --- | --- | --- | --- |'];
  for (const r of rows) lines.push(`| ${r.gate} | ${r.runs} | ${r.failures} | ${r.defects} | ${r.minutes} |`);
  lines.push('', 'A gate with no runs has no evidence. A relaxation needs runs, and failures that were not real defects.');
  return lines.join('\n') + '\n';
}

function main(argv) {
  const json = argv.includes('--json');
  const files = argv.filter(a => a !== '--json');
  if (files.length === 0) { console.error('Usage: report-gates.mjs [--json] <state.md>...'); return 2; }
  const result = report(files);
  result.problems.forEach(p => console.error(`- ${p}`));
  process.stdout.write(json ? JSON.stringify(result.rows, null, 2) + '\n' : toMarkdown(result));
  return result.problems.length === 0 ? 0 : 1;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) process.exit(main(process.argv.slice(2)));
