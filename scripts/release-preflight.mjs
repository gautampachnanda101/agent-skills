#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { releaseEvidence } from './check-release-evidence.mjs';
import { plan as pluginReleasePlan } from './release.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export function releasePreflight(rootDir = root, { minRate = 1 } = {}) {
  const problems = [];
  const packageJson = JSON.parse(fs.readFileSync(path.join(rootDir, 'package.json'), 'utf8'));
  const pluginJson = JSON.parse(fs.readFileSync(path.join(rootDir, '.claude-plugin', 'plugin.json'), 'utf8'));
  const semver = /^[0-9]+\.[0-9]+\.[0-9]+$/;

  if (!semver.test(packageJson.version)) problems.push(`package.json has invalid version "${packageJson.version}"`);
  if (!semver.test(pluginJson.version)) problems.push(`plugin.json has invalid version "${pluginJson.version}"`);
  if (packageJson.private !== false) problems.push('package.json must set private=false');
  if (packageJson.publishConfig?.access !== 'public') problems.push('package.json must set publishConfig.access=public');

  try {
    const release = pluginReleasePlan(rootDir);
    if (!release.notes) problems.push(`no release notes found for ${release.tag}`);
  } catch (error) {
    problems.push(error.message);
  }

  const evidence = releaseEvidence(rootDir, { minRate });
  return {
    packageVersion: packageJson.version,
    pluginVersion: pluginJson.version,
    evidence,
    problems: [
      ...problems,
      ...evidence.problems.map(problem => `behaviour evidence: ${problem.skill}#${problem.eval}: ${problem.why}`),
    ],
  };
}

function main() {
  const args = process.argv.slice(2);
  const at = args.indexOf('--min-rate');
  const minRate = at === -1 ? 1 : Number(args[at + 1]);
  const rest = at === -1 ? args : args.filter((_, index) => index !== at && index !== at + 1);
  if (rest.length || !(minRate >= 0 && minRate <= 1)) {
    console.error('Usage: node scripts/release-preflight.mjs [--min-rate <0 to 1>]');
    process.exit(2);
  }
  const result = releasePreflight(root, { minRate });
  console.log(`Release preflight: npm ${result.packageVersion}, plugin ${result.pluginVersion}`);
  console.log(`Behaviour evidence: ${result.evidence.verified.length} current, ${result.evidence.weak.length} weak, ${result.evidence.unmeasured.length} unmeasured.`);
  for (const item of result.evidence.weak) {
    console.log(`weak: ${item.skill}#${item.eval} passed ${item.passed} of ${item.runs} runs`);
  }
  for (const problem of result.problems) console.log(`problem: ${problem}`);
  process.exit(result.problems.length ? 1 : 0);
}

if (process.argv[1] && fs.realpathSync(fileURLToPath(import.meta.url)) === fs.realpathSync(process.argv[1])) main();
