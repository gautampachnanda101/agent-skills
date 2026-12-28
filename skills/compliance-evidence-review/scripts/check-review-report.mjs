#!/usr/bin/env node
/**
 * Checks a architecture-change-impact report's structure, whatever wrote it. It does not
 * judge whether the findings are right; the evals do that.
 *   - a Verdict heading or line, with one of: supported, supported after changes, unsupported
 *   - a Findings table with Severity, Location, Evidence, and Suggested
 *     direction columns
 *   - every severity one of blocker, major, minor, nit, question
 *   - findings ordered from most to least severe
 *   - a blocker or major means the verdict is not ready
 *
 * Usage: node check-review-report.mjs [--json] <report.md>
 * Exits 1 on any problem, 2 on bad usage. Zero dependencies.
 */
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const VERDICTS = ["supported", "supported after changes", "unsupported"];
const FAIL_VERDICT = 'unsupported';
const SEVERITIES = ['blocker', 'major', 'minor', 'nit', 'question'];
const COLUMNS = [['severity', /^severity/], ['location', /^location/], ['evidence', /^evidence/], ['suggested direction', /suggest|direction|\bfix/]];
// A section starts at a heading or a bold label line, such as **Findings**.
const SECTION = /^(?:#+\s+|\*\*)/;
const VERDICT_LINE = /^[#*\s]*(?:\d+\.\s*)?[*_]*verdict\b/i;
const FINDINGS_LINE = /^(?:#+\s+|\*\*)(?:\d+\.\s*)?(?:\*\*)?findings\b/i;
const FENCE_START = /^(`{3,}|~{3,})/;

function cells(row) {
  const text = row.trim().replace(/^\||\|$/g, '');
  const out = [];
  let cell = '';
  let i = 0;
  while (i < text.length) {
    const ch = text[i];
    const close = ch === '`' ? text.indexOf('`', i + 1) : -1;
    if (close !== -1) {
      cell += text.slice(i, close + 1);
      i = close + 1;
    } else if (ch === '\\' && i + 1 < text.length) {
      cell += text.slice(i, i + 2);
      i += 2;
    } else if (ch === '|') {
      if (cell !== '') out.push(cell);
      if (i > 0 && text[i - 1] === '|') out.push('');
      cell = '';
      i++;
    } else {
      cell += ch;
      i++;
    }
  }
  if (cell !== '') out.push(cell);
  return out.map(c => c.trim());
}

export function verdict(text) {
  const lines = text.split('\n');
  const at = lines.findIndex(line => VERDICT_LINE.test(line));
  if (at === -1) return null;
  // The verdict may sit on the heading line or on the next line that has text.
  const next = lines.slice(at + 1).find(line => line.trim() !== '') ?? '';
  const block = `${lines[at]}\n${next}`.toLowerCase().replace(/[`*_]/g, '');
  return VERDICTS.filter(v => block.includes(v)).sort((a, b) => b.length - a.length)[0] ?? '';
}

// Drops fenced code blocks, so an example inside one is not read as a finding.
// A fence that is never closed is kept.
function withoutFences(text) {
  const kept = [];
  let open = null;
  for (const line of text.split('\n')) {
    if (open) {
      open.held.push(line);
      if (line.trimEnd() === open.fence) {
        kept.push('');
        open = null;
      }
      continue;
    }
    const start = FENCE_START.exec(line);
    if (start) open = { fence: start[1], held: [line] };
    else kept.push(line);
  }
  if (open) kept.push(...open.held);
  return kept;
}

export function findings(text) {
  const lines = withoutFences(text);
  const start = lines.findIndex(line => FINDINGS_LINE.test(line));
  if (start === -1) return { header: null, rows: [] };
  let header = null;
  const rows = [];
  for (const line of lines.slice(start + 1)) {
    if (SECTION.test(line)) break;
    if (!line.trim().startsWith('|')) {
      if (header && rows.length) break;
      continue;
    }
    const row = cells(line);
    if (!header) {
      header = row.map(cell => cell.replace(/[`*_]/g, '').toLowerCase());
      continue;
    }
    if (row.every(cell => /^:?-+:?$/.test(cell))) continue;
    const at = header.findIndex(cell => cell.startsWith('severity'));
    rows.push({ severity: (row[at] ?? '').replace(/[`*_]/g, '').trim().toLowerCase(), text: line });
  }
  return { header, rows };
}

function verdictProblems(found) {
  if (found === null) return [{ rule: 'verdict', message: 'no Verdict heading or line' }];
  if (!found) return [{ rule: 'verdict', message: `the verdict is not one of: ${VERDICTS.join(', ')}` }];
  return [];
}

function columnProblems(header) {
  if (!header) return [{ rule: 'findings', message: 'no Findings section with a table' }];
  return COLUMNS
    .filter(([, pattern]) => !header.some(cell => pattern.test(cell)))
    .map(([name]) => ({ rule: 'columns', message: `the findings table has no ${name} column` }));
}

// A question is a kind of finding, not a level, so it does not count
// when checking order.
function severityProblems(rows) {
  const problems = [];
  let last = -1;
  for (const row of rows) {
    const rank = SEVERITIES.indexOf(row.severity);
    if (rank === -1) {
      problems.push({ rule: 'severity', message: `"${row.severity}" is not a severity: ${row.text.trim().slice(0, 80)}` });
    } else if (row.severity !== 'question') {
      if (rank < last) problems.push({ rule: 'order', message: `a ${row.severity} finding comes after a less severe one` });
      last = Math.max(last, rank);
    }
  }
  return problems;
}

export function checkReport(text) {
  const found = verdict(text);
  const { header, rows } = findings(text);
  const problems = [...verdictProblems(found), ...columnProblems(header), ...severityProblems(rows)];
  const serious = rows.some(row => row.severity === 'blocker' || row.severity === 'major');
  if (found && serious && found !== FAIL_VERDICT) {
    problems.push({ rule: 'verdict', message: `a blocker or major finding needs the verdict "${FAIL_VERDICT}", not "${found}"` });
  }
  return problems;
}

function main() {
  const args = process.argv.slice(2);
  const json = args.includes('--json');
  const files = args.filter(arg => arg !== '--json');
  if (files.length !== 1) {
    console.error('Usage: node check-review-report.mjs [--json] <report.md>');
    process.exit(2);
  }
  let text;
  try {
    text = fs.readFileSync(files[0], 'utf8');
  } catch (error) {
    console.error(`check-review-report: cannot read ${files[0]}: ${error.code ?? error.message}`);
    process.exit(2);
  }
  const report = checkReport(text);
  if (json) console.log(JSON.stringify({ problems: report }, null, 2));
  else {
    for (const p of report) console.log(`${files[0]}: ${p.rule}: ${p.message}`);
    console.log(`Checked the report: ${report.length} problem(s).`);
  }
  process.exit(report.length ? 1 : 0);
}

// Compare real paths, so a symlinked or space-containing path still runs.
if (process.argv[1] && fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url))) main();
