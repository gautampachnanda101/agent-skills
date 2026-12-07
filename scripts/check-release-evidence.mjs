#!/usr/bin/env node
/**
 * Requires current behaviour-evidence recordings before a release.
 * A recording is current when its saved skill_digest matches SKILL.md and its
 * other loadable skill assets. It is also unverified if agent/model metadata
 * is missing. Run after recording with:
 *   make skill-agent-evals AGENT=<assistant> MODEL=<model> ... RECORD=1
 *
 * Usage: node scripts/check-release-evidence.mjs [--json]
 * Exits 1 if any eval case is missing or stale, 2 on bad usage.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { staleRecordings, loadCases } from './agent-evals.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export function assertCurrentEvidence(evidence) {
  if (evidence.problems.length) {
    const details = evidence.problems.map(problem => `${problem.skill}#${problem.eval}: ${problem.why}`).join('\n');
    throw new Error(`behaviour evidence is not current (${evidence.problems.length} problem(s))\n${details}`);
  }
  return evidence.verified;
}

export function releaseEvidence(rootDir = root) {
  const stale = staleRecordings();
  const unverified = [];
  const verified = [];
  for (const skill of fs.readdirSync(path.join(rootDir, 'skills')).filter(name => loadCases(name)).sort()) {
    for (const evalCase of loadCases(skill).evals) {
      const file = path.join(rootDir, 'skills', skill, 'tests', 'agent-transcripts', `${evalCase.id}.json`);
      if (!fs.existsSync(file)) continue;
      const stored = JSON.parse(fs.readFileSync(file, 'utf8'));
      if (!stored.agent || !stored.model) unverified.push({ skill, eval: evalCase.id, why: 'recording has no agent/model metadata' });
      else if (!stale.some(item => item.skill === skill && item.eval === evalCase.id)) verified.push({ skill, eval: evalCase.id, agent: stored.agent, model: stored.model, recorded: stored.recorded });
    }
  }
  return { verified, problems: [...stale, ...unverified] };
}

function main() {
  const args = process.argv.slice(2);
  if (args.some(arg => arg !== '--json')) {
    console.error('Usage: node scripts/check-release-evidence.mjs [--json]');
    process.exit(2);
  }
  const evidence = releaseEvidence();
  if (args.includes('--json')) console.log(JSON.stringify(evidence, null, 2));
  else {
    for (const problem of evidence.problems) console.log(`${problem.skill}#${problem.eval}: ${problem.why}`);
    console.log(`Release behaviour evidence: ${evidence.verified.length} current, ${evidence.problems.length} problem(s).`);
  }
  process.exit(evidence.problems.length ? 1 : 0);
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url))) main();
