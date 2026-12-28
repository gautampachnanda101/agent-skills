/**
 * Shared helpers for the harness checkers: a small reader for the front matter
 * of harness files, the names of the baseline gates, and the fast-track review
 * window. No dependencies, no network.
 *
 * The reader understands the subset of YAML the harness formats use: scalars,
 * inline lists `[a, b]`, inline maps `{ a: 1 }`, nested maps, and block lists
 * of scalars or maps. Anything else is a format error, reported with its line.
 */
import fs from 'node:fs';
import path from 'node:path';

export const BASELINE_GATES = [
  'local-validation', 'full-ci', 'tests-first', 'small-planned-changes', 'independent-review',
  'security-gates', 'no-secrets', 'documentation', 'changelog-version', 'person-merges',
];
/** Gates that never accept a relaxation (S4, S8 and S10, and the gate that holds every S-gate). */
export const NEVER_RELAXED = ['security-gates', 'no-secrets', 'person-merges'];
export const LOOPS = ['fix', 'review', 'lifecycle', 'scheduled'];
export const RUNS = ['on-stage-end', 'in-ci', 'on-commit', 'scheduled'];
export const CEILING_DAYS = 5;

export class FormatError extends Error {}

function scalar(text) {
  const t = text.trim();
  if (/^".*"$/.test(t) || /^'.*'$/.test(t)) return t.slice(1, -1);
  if (/^-?\d+$/.test(t)) return Number(t);
  if (t === 'true') return true;
  if (t === 'false') return false;
  if (t === 'null' || t === '~' || t === '') return null;
  return t;
}

function splitTop(text) {
  const parts = [];
  let depth = 0;
  let current = '';
  for (const ch of text) {
    if (ch === '[' || ch === '{') depth++;
    if (ch === ']' || ch === '}') depth--;
    if (ch === ',' && depth === 0) { parts.push(current); current = ''; } else current += ch;
  }
  if (current.trim() !== '') parts.push(current);
  return parts;
}

function inline(text) {
  const t = text.trim();
  if (t.startsWith('[') && t.endsWith(']')) return splitTop(t.slice(1, -1)).map(inline);
  if (t.startsWith('{') && t.endsWith('}')) {
    const out = {};
    for (const part of splitTop(t.slice(1, -1))) {
      const at = part.indexOf(':');
      if (at < 0) throw new FormatError(`not a key and value: "${part.trim()}"`);
      out[part.slice(0, at).trim()] = inline(part.slice(at + 1));
    }
    return out;
  }
  return scalar(t);
}

function keyValue(text, number) {
  const at = text.indexOf(':');
  if (at < 1) throw new FormatError(`line ${number}: expected "key: value"`);
  return [text.slice(0, at).trim(), text.slice(at + 1).trim()];
}

const isItem = text => text.startsWith('- ') || text === '-';

/** Parses lines[from..] at the given indent, returns [value, nextIndex]. */
function block(lines, from, indent) {
  if (isItem(lines[from].text)) return list(lines, from, indent);
  const out = {};
  let i = from;
  while (i < lines.length && lines[i].indent === indent && !isItem(lines[i].text)) {
    const [key, rest] = keyValue(lines[i].text, lines[i].number);
    if (rest !== '') { out[key] = inline(rest); i++; continue; }
    if (i + 1 < lines.length && lines[i + 1].indent > indent) {
      [out[key], i] = block(lines, i + 1, lines[i + 1].indent);
    } else if (i + 1 < lines.length && lines[i + 1].indent === indent && isItem(lines[i + 1].text)) {
      [out[key], i] = list(lines, i + 1, indent);
    } else { out[key] = null; i++; }
  }
  if (i < lines.length && lines[i].indent > indent) throw new FormatError(`line ${lines[i].number}: unexpected indent`);
  return [out, i];
}

function list(lines, from, indent) {
  const out = [];
  let i = from;
  while (i < lines.length && lines[i].indent === indent && isItem(lines[i].text)) {
    const rest = lines[i].text.slice(1).trim();
    if (!/^[A-Za-z0-9_-]+:(\s|$)/.test(rest)) { out.push(inline(rest)); i++; continue; }
    // A map item: the first key is on the dash line, the others are indented under it.
    const inner = indent + 2;
    const sub = [{ ...lines[i], text: rest, indent: inner }];
    i++;
    while (i < lines.length && lines[i].indent >= inner) { sub.push(lines[i]); i++; }
    out.push(block(sub, 0, inner)[0]);
  }
  return [out, i];
}

/** Reads `---` front matter and returns { data, body }. Throws FormatError. */
export function parseFrontMatter(text) {
  const match = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/.exec(text);
  if (!match) throw new FormatError('missing front matter between --- lines');
  const lines = [];
  match[1].split(/\r?\n/).forEach((raw, n) => {
    if (raw.trim() === '' || raw.trim().startsWith('#')) return;
    if (raw.startsWith('\t') || /^ *\t/.test(raw)) throw new FormatError(`line ${n + 2}: tabs are not allowed for indentation`);
    lines.push({ number: n + 2, indent: /^ */.exec(raw)[0].length, text: raw.trim() });
  });
  if (lines.length === 0) throw new FormatError('front matter is empty');
  const [data, end] = block(lines, 0, lines[0].indent);
  if (end < lines.length) throw new FormatError(`line ${lines[end].number}: could not read this line`);
  return { data, body: match[2] };
}

/** Reads one harness file: { data, body, file } or { error, file }. */
export function readHarnessFile(file) {
  try {
    return { ...parseFrontMatter(fs.readFileSync(file, 'utf8')), file };
  } catch (error) {
    if (error instanceof FormatError) return { error: error.message, file };
    if (error.code === 'ENOENT') return { error: 'file not found', file };
    throw error;
  }
}

/**
 * Workflows are defined once, in docs/workflows/<name>.json, as decision 0014
 * sets out. The harness adds fields to a stage (baseline, checks) and layers
 * tracks, loops and state on top; it does not keep a second workflow format.
 */
export function listWorkflows(root) {
  const dir = path.join(root, 'docs', 'workflows');
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).filter(f => f.endsWith('.json')).sort().map(f => {
    const file = path.join(dir, f);
    const stem = path.basename(f, '.json');
    try {
      return { file, stem, data: JSON.parse(fs.readFileSync(file, 'utf8')) };
    } catch {
      return { file, stem, error: 'is not valid JSON' };
    }
  });
}

export function readWorkflow(root, name) {
  return listWorkflows(root).find(w => w.stem === name) ?? { error: 'file not found' };
}

export function listMarkdown(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).filter(f => f.endsWith('.md') && f !== 'README.md').sort().map(f => path.join(dir, f));
}

/** The date `days` working days after `start`, skipping Saturdays and Sundays. */
export function addWorkingDays(start, days) {
  const d = new Date(start);
  let left = days;
  while (left > 0) {
    d.setUTCDate(d.getUTCDate() + 1);
    const day = d.getUTCDay();
    if (day !== 0 && day !== 6) left--;
  }
  return d;
}

export const isoDate = d => d.toISOString().slice(0, 10);

/** Working days allowed before the follow-up review, or null when the fast track is not allowed. */
export function reviewWindowDays(severity, impact) {
  const reaches = impact === 'production' || impact === 'customer-data';
  switch (severity) {
    case 'critical': return reaches ? 1 : 2;
    case 'high': return reaches ? 2 : 3;
    case 'medium': return 5;
    default: return null;
  }
}
