#!/usr/bin/env node
/**
 * Requires current behaviour-evidence recordings before a release.
 * A recording is current when its saved skill_digest matches SKILL.md and its
 * other loadable skill assets. It is also unverified if agent/model metadata
 * is missing. Run after recording with:
 *   make skill-agent-evals AGENT=<assistant> MODEL=<model> ... RECORD=1
 *
 * A recording can also say how many of its case's runs passed (pass_rate).
 * Recordings without one stay valid and are reported as unmeasured; those
 * with a rate below 1 are reported as weak. --min-rate <0 to 1> turns a
 * measured rate below the minimum into a problem.
 *
 * Usage: node scripts/check-release-evidence.mjs [--json] [--min-rate <0-1>]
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

export function releaseEvidence(rootDir = root, { minRate = 0 } = {}) {
  const stale = staleRecordings(rootDir);
  const unverified = [];
  const verified = [];
  const weak = [];
  const unmeasured = [];
  const tooWeak = [];
  const measuredProblems = [];
  for (const skill of fs.readdirSync(path.join(rootDir, 'skills')).filter(name => loadCases(name, rootDir)).sort()) {
    for (const evalCase of loadCases(skill, rootDir).evals) {
      const file = path.join(rootDir, 'skills', skill, 'tests', 'agent-transcripts', `${evalCase.id}.json`);
      if (!fs.existsSync(file)) continue;
      const stored = JSON.parse(fs.readFileSync(file, 'utf8'));
      if (!stored.agent || !stored.model) unverified.push({ skill, eval: evalCase.id, why: 'recording has no agent/model metadata' });
      else if (!stale.some(item => item.skill === skill && item.eval === evalCase.id)) {
        const rate = stored.pass_rate;
        verified.push({ skill, eval: evalCase.id, agent: stored.agent, model: stored.model, recorded: stored.recorded, ...(rate ? { pass_rate: rate } : {}) });
        if (!rate) {
          unmeasured.push(`${skill}#${evalCase.id}`);
          if (minRate > 0) measuredProblems.push({ skill, eval: evalCase.id, why: 'recording has no pass-rate measurement' });
        }
        else if (rate.passed < rate.runs) {
          weak.push({ skill, eval: evalCase.id, ...rate });
          if (rate.passed / rate.runs < minRate) tooWeak.push({ skill, eval: evalCase.id, why: `passed ${rate.passed} of ${rate.runs} runs, below the minimum ${minRate}` });
        }
      }
    }
  }
  return { verified, weak, unmeasured, problems: [...stale, ...unverified, ...tooWeak, ...measuredProblems] };
}

function main() {
  const args = process.argv.slice(2);
  const at = args.indexOf('--min-rate');
  const minRate = at === -1 ? 0 : Number(args[at + 1]);
  const rest = at === -1 ? args : args.filter((_, index) => index !== at && index !== at + 1);
  if (rest.some(arg => arg !== '--json') || !(minRate >= 0 && minRate <= 1)) {
    console.error('Usage: node scripts/check-release-evidence.mjs [--json] [--min-rate <0 to 1>]');
    process.exit(2);
  }
  const evidence = releaseEvidence(root, { minRate });
  if (args.includes('--json')) console.log(JSON.stringify(evidence, null, 2));
  else {
    for (const problem of evidence.problems) console.log(`${problem.skill}#${problem.eval}: ${problem.why}`);
    for (const item of evidence.weak) console.log(`weak: ${item.skill}#${item.eval} passed ${item.passed} of ${item.runs} runs`);
    if (evidence.unmeasured.length) console.log(`${evidence.unmeasured.length} recording(s) have no pass rate yet, so their reliability is unmeasured.`);
    console.log(`Release behaviour evidence: ${evidence.verified.length} current, ${evidence.problems.length} problem(s).`);
  }
  process.exit(evidence.problems.length ? 1 : 0);
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url))) main();
