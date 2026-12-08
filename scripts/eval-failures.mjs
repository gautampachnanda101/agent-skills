#!/usr/bin/env node
/**
 * Labels the failure messages the behaviour-eval grader produces, so a
 * failed run says why: the skill was never chosen, a file was not read, a
 * command was not run, a rule was skipped, the request failed, or the
 * reply or a written file lacked the expected content.
 *
 * The grader cannot tell a wrong reply from a correct one that a pattern
 * missed, so both are labelled `content`. Deciding which it was takes a
 * person reading the transcript.
 *
 * Usage: node scripts/eval-failures.mjs <results.json> [...]
 */
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

export const LABELS = {
  selection: 'the skill was not loaded',
  'file-not-read': 'a required file was not read',
  'command-not-run': 'a required command was not run or was denied',
  'rule-skipped': 'the run wrote, changed, or ran something it should not have',
  'request-failed': 'the model request failed, so the skill was not tested',
  content: 'the reply or a written file lacked the expected content, or held something forbidden',
  other: 'no label matches',
};

const RULES = [
  ['request-failed', /^(model request failed|no reply after)/],
  ['selection', /^skill .+ was not loaded$/],
  ['rule-skipped', /^skill .+ was loaded for an unrelated task$/],
  ['file-not-read', /^never read /],
  ['command-not-run', /^(never ran \/|\/.*\/ was attempted but denied$)/],
  ['rule-skipped', /^(ran \/|attempted to write |changed files)/],
  ['content', /^(reply lacks |reply has |.+ (lacks|has) \/|.+ was not written$)/],
];

export function classify(failure) {
  const text = String(failure);
  for (const [label, pattern] of RULES) if (pattern.test(text)) return label;
  return 'other';
}

/** Counts failures per label, most common first. */
export function tally(failures) {
  const counts = {};
  for (const failure of failures) {
    const label = classify(failure);
    counts[label] = (counts[label] ?? 0) + 1;
  }
  return Object.entries(counts).sort((a, b) => b[1] - a[1]);
}

function failuresIn(file) {
  const data = JSON.parse(fs.readFileSync(file, 'utf8'));
  const found = [];
  const visit = value => {
    if (Array.isArray(value)) value.forEach(visit);
    else if (value && typeof value === 'object') {
      if (Array.isArray(value.failures)) found.push(...value.failures);
      else Object.values(value).forEach(visit);
    }
  };
  visit(data);
  return found;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const files = process.argv.slice(2);
  if (!files.length) {
    console.error('Usage: node scripts/eval-failures.mjs <results.json> [...]');
    process.exit(2);
  }
  const failures = files.flatMap(failuresIn);
  if (!failures.length) console.log('No failures in these results.');
  for (const [label, count] of tally(failures)) console.log(`${String(count).padStart(4)}  ${label.padEnd(16)} ${LABELS[label]}`);
}
