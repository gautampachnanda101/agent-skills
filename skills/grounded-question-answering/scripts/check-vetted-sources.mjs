#!/usr/bin/env node
/**
 * Checks the strict, line-oriented subset used by vetted-sources.yaml.
 * The subset supports scalar properties and a sources list; values stay on
 * one line. This is intentional so the check is dependency-free and easy to
 * audit. It does not fetch a target.
 *
 * Usage: node check-vetted-sources.mjs [--json] <vetted-sources.yaml>
 * Exits 1 on any problem, 2 on bad usage. Zero dependencies.
 */
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const KINDS = new Set(['standard', 'repository', 'file', 'url', 'documentation', 'data', 'image']);
const TRUST = new Set(['normative', 'primary', 'vetted', 'leads-only']);
const ACCESS = new Set(['explicit-only', 'explicit-or-approved', 'always']);

function unquote(value) {
  const trimmed = value.trim();
  if ((trimmed.startsWith('"') && trimmed.endsWith('"')) || (trimmed.startsWith("'") && trimmed.endsWith("'"))) return trimmed.slice(1, -1);
  return trimmed;
}

export function parseSources(text) {
  const result = [];
  let current = null;
  let allowedDomains = false;
  let rules = false;
  let indent = 0;
  for (const [index, raw] of text.replace(/\r/g, '').split('\n').entries()) {
    const stripped = raw.replace(/\s+#.*$/, '');
    if (!stripped.trim() || stripped.trim().startsWith('#')) continue;
    const domainItem = /^( +)-\s+(.+)$/.exec(stripped);
    if (allowedDomains && domainItem) {
      result.domains = [...(result.domains ?? []), unquote(domainItem[2])];
      continue;
    }
    const match = /^( *)(- )?([A-Za-z_][\w-]*):(?:\s*(.*))?$/.exec(stripped);
    if (!match) continue;
    const [, spaces, list, key, rawValue] = match;
    const depth = spaces.length;
    const value = unquote(rawValue ?? '');
    if (list && depth === 2) {
      current = { line: index + 1 };
      result.push(current);
      allowedDomains = false;
      rules = false;
      indent = depth;
      current[key] = value;
    } else if (key === 'sources') {
      current = null;
      allowedDomains = false;
      rules = false;
      indent = depth;
    } else if (key === 'allowed_domains') {
      current = null;
      allowedDomains = true;
      rules = false;
      indent = depth;
    } else if (key === 'rules') {
      current = null;
      allowedDomains = false;
      rules = true;
      indent = depth;
    } else if (stripped.trim().startsWith('- ') && (allowedDomains || current) && depth > indent) {
      const item = unquote(stripped.trim().slice(2));
      if (allowedDomains) result.domains = [...(result.domains ?? []), item];
    } else if (current && depth > 2) {
      current[key] = value;
    } else if (rules && depth > indent) {
      void key;
    }
  }
  return result;
}

export function checkSources(text) {
  const problems = [];
  const sources = parseSources(text);
  if (!/^version:\s*1\s*$/m.test(text)) problems.push({ rule: 'version', message: 'version must be 1' });
  if (!sources.length) problems.push({ rule: 'sources', message: 'no sources are listed' });
  const ids = new Set();
  for (const source of sources) {
    const id = source.id || `<line ${source.line}>`;
    if (!source.id) problems.push({ rule: 'id', message: `source at line ${source.line} has no id` });
    else if (ids.has(source.id)) problems.push({ rule: 'id', message: `source id ${source.id} is repeated` });
    ids.add(source.id);
    if (!KINDS.has(source.kind ?? '')) problems.push({ rule: 'kind', message: `${id} kind must be one of ${[...KINDS].join(', ')}` });
    if (!source.target) problems.push({ rule: 'target', message: `${id} has no target` });
    if (!TRUST.has(source.trust ?? '')) problems.push({ rule: 'trust', message: `${id} trust must be one of ${[...TRUST].join(', ')}` });
    if (!ACCESS.has(source.access ?? '')) problems.push({ rule: 'access', message: `${id} access must be one of ${[...ACCESS].join(', ')}` });
    if (/(?:^|[/.:])(\*|\*\.)(?:$|[/.:])|^\*$/.test(source.target ?? '')) problems.push({ rule: 'target', message: `${id} target uses a wildcard that approves too much` });
    if ((source.kind === 'repository' || source.kind === 'standard') && !source.ref && !/^https?:\/\//.test(source.target ?? '')) problems.push({ rule: 'version', message: `${id} repository target has no ref; pin the code being cited` });
    if (/\b(blog|podcast)\b/i.test(`${source.kind} ${source.target}`) && source.trust !== 'leads-only') problems.push({ rule: 'trust', message: `${id} blog/podcast source must have trust: leads-only` });
  }
  for (const domain of sources.domains ?? []) {
    if (!/^[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+$/.test(domain)) problems.push({ rule: 'domain', message: `allowed domain ${domain} is not an exact domain` });
  }
  if (!/podcasts:\s*leads-only\b/m.test(text)) problems.push({ rule: 'rules', message: 'rules.podcasts must be leads-only' });
  if (!/blogs:\s*leads-only\b/m.test(text)) problems.push({ rule: 'rules', message: 'rules.blogs must be leads-only' });
  if (!/network:\s*(?:explicit-only|approved-when-not-explicit)\b/m.test(text)) problems.push({ rule: 'rules', message: 'rules.network must require explicit or approved network access' });
  return problems;
}

function main() {
  const args = process.argv.slice(2);
  const json = args.includes('--json');
  const files = args.filter(arg => arg !== '--json');
  if (files.length !== 1) {
    console.error('Usage: node check-vetted-sources.mjs [--json] <vetted-sources.yaml>');
    process.exit(2);
  }
  let text;
  try {
    text = fs.readFileSync(files[0], 'utf8');
  } catch (error) {
    console.error(`check-vetted-sources: cannot read ${files[0]}: ${error.code ?? error.message}`);
    process.exit(2);
  }
  const problems = checkSources(text);
  if (json) console.log(JSON.stringify({ problems }, null, 2));
  else {
    for (const problem of problems) console.log(`${files[0]}: ${problem.rule}: ${problem.message}`);
    console.log(`Checked ${parseSources(text).length} vetted source(s): ${problems.length} problem(s).`);
  }
  process.exit(problems.length ? 1 : 0);
}

if (process.argv[1] && fs.existsSync(process.argv[1]) && fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url))) main();
