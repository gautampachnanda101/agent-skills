#!/usr/bin/env node
/**
 * Checks that harness state files, audit logs and scheduled-check reports hold
 * no secrets or personal data. It reads the files given and prints the line
 * and the kind of match, never the matched text, so the checker's own output
 * does not leak what it found.
 *
 * Fails when a file contains:
 *   - a private key block
 *   - a token in a well-known shape (cloud access keys, GitHub, Slack and
 *     npm tokens, JSON web tokens)
 *   - a credential assigned in text (password, secret, token or api key set
 *     to a value of 8 or more characters that is not a placeholder)
 *   - an email address, other than one at an example or no-reply domain
 *   - a long line that looks like encoded data (a base64 run of 60+ characters)
 *
 * It is a net, not a proof: the repository's own secret scanner still runs.
 *
 * Usage:
 *   node scripts/check-redaction.mjs <file>...
 * Exits 1 when a file fails.
 */
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const RULES = [
  ['a private key block', /-----BEGIN [A-Z ]*PRIVATE KEY-----/],
  ['a cloud access key', /\b(AKIA|ASIA)[0-9A-Z]{16}\b/],
  ['a GitHub token', /\b(ghp|gho|ghu|ghs|ghr|github_pat)_[A-Za-z0-9_]{20,}\b/],
  ['a Slack token', /\bxox[abprs]-[A-Za-z0-9-]{10,}\b/],
  ['an npm token', /\bnpm_[A-Za-z0-9]{30,}\b/],
  ['a JSON web token', /\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b/],
  ['encoded data', /[A-Za-z0-9+/]{60,}={0,2}/],
];
const ASSIGNED = /\b(password|passwd|secret|token|api[_-]?key)\b["']?\s*[:=]\s*["']?([^\s"',;]{8,})/i;
const PLACEHOLDER = /^(<.*>|\{.*\}|\$\{.*\}|\*+|x{4,}|example|changeme|redacted|\[redacted\])$/i;
const EMAIL = /\b[A-Za-z0-9._%+-]+@([A-Za-z0-9.-]+\.[A-Za-z]{2,})\b/g;
const SAFE_DOMAIN = /(^|\.)(example\.(com|org|net)|users\.noreply\.github\.com|noreply\.github\.com)$|^noreply\./i;

export function scan(text) {
  const found = [];
  text.split(/\r?\n/).forEach((line, i) => {
    const n = i + 1;
    for (const [kind, pattern] of RULES) if (pattern.test(line)) found.push({ line: n, kind });
    const assigned = ASSIGNED.exec(line);
    if (assigned && !PLACEHOLDER.test(assigned[2])) found.push({ line: n, kind: 'a credential set to a value' });
    for (const m of line.matchAll(EMAIL)) {
      if (!SAFE_DOMAIN.test(m[1])) found.push({ line: n, kind: 'an email address' });
    }
  });
  return found;
}

export function check(files) {
  return files.flatMap(file => {
    if (!fs.existsSync(file)) return [`${file}: no such file`];
    return scan(fs.readFileSync(file, 'utf8')).map(f => `${file}:${f.line}: looks like ${f.kind}`);
  });
}

function main(argv) {
  if (argv.length === 0) { console.error('Usage: check-redaction.mjs <file>...'); return 2; }
  const problems = check(argv);
  if (problems.length === 0) { console.log('Redaction: 0 problem(s).'); return 0; }
  problems.forEach(p => console.log(`- ${p}`));
  console.log(`Redaction: ${problems.length} problem(s).`);
  return 1;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) process.exit(main(process.argv.slice(2)));
