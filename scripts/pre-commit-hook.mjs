#!/usr/bin/env node
/**
 * Runs one of the skills' bundled checkers as a pre-commit hook, for
 * repositories that use this one as a hook source (.pre-commit-hooks.yaml).
 *
 * Usage: pre-commit-hook.mjs <checker> [<checker options>] <files...>
 *
 * The checker is named without its folder, for example check-page. Checkers
 * that take one file at a time run once per file. Exits 1 if any run finds a
 * problem, 2 on bad usage. Zero dependencies.
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// Checker name -> [skill, takes one file at a time]
export const CHECKERS = {
  'check-page': ['documentation-author', false],
  'check-workflow': ['ci-workflow-review', false],
  'check-iac': ['infrastructure-change-review', false],
  'check-descriptors': ['backstage-catalog-builder', false],
  'check-techdocs': ['backstage-catalog-builder', false],
  'check-decision-record': ['decision-record-author', false],
  'check-specification': ['specification-author', false],
  'check-change-plan': ['change-plan-author', true],
  'check-step': ['change-implementer', true],
  'check-traceability': ['change-implementer', false],
  'check-test-plan': ['test-plan-author', true],
  'check-release-notes': ['release-notes-author', true],
  'check-vetted-sources': ['grounded-question-answering', true],
  'check-guardrails': ['repository-guardrails', true],
  'check-repository-instructions': ['repository-instructions-author', true],
  'check-grounded-answer': ['grounded-question-answering', true],
};

function main() {
  const [name, ...rest] = process.argv.slice(2);
  if (!CHECKERS[name]) {
    console.error(`pre-commit-hook: unknown checker "${name ?? ''}"; use one of ${Object.keys(CHECKERS).join(', ')}`);
    process.exit(2);
  }
  const [skill, single] = CHECKERS[name];
  const script = path.join(root, 'skills', skill, 'scripts', `${name}.mjs`);
  // Options come before the files; an option's value follows it.
  const options = [];
  let i = 0;
  while (i < rest.length && rest[i].startsWith('--')) {
    options.push(rest[i]);
    if (['--spec', '--dir', '--root'].includes(rest[i]) && i + 1 < rest.length) options.push(rest[++i]);
    i++;
  }
  const files = rest.slice(i);
  if (!files.length && !options.includes('--dir')) process.exit(0);
  const batches = single ? files.map(file => [file]) : [files];
  let status = 0;
  for (const batch of batches) {
    const result = spawnSync(process.execPath, [script, ...options, ...batch], { stdio: 'inherit' });
    if (result.status === 2) process.exit(2);
    if (result.status !== 0) status = 1;
  }
  process.exit(status);
}

if (process.argv[1] && fs.realpathSync(fileURLToPath(import.meta.url)) === fs.realpathSync(process.argv[1])) main();
