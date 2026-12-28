#!/usr/bin/env node
/**
 * Checks that every stage of the software lifecycle is covered.
 *
 * docs/lifecycle-coverage.json lists each stage with the skills that cover it, the persona who
 * approves it and the check that must pass. A stage fails when it has no skill and no loop, when a
 * named skill or loop does not exist, when a skill has no recorded passing run, or when the persona
 * does not exist. With --fresh, a skill whose recordings are out of date also fails.
 *
 * Usage: node scripts/check-lifecycle-coverage.mjs [--file <json>] [--root <dir>] [--fresh] [--json]
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { staleRecordings } from './agent-evals.mjs';

const here = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const recordedRuns = (root, skill) => {
  const dir = path.join(root, 'skills', skill, 'tests', 'agent-transcripts');
  return fs.existsSync(dir) ? fs.readdirSync(dir).filter(name => name.endsWith('.json')).length : 0;
};

/** Returns { problems, summary } for a parsed coverage file. */
export function checkCoverage(data, { root = here, fresh = false, stale = [] } = {}) {
  const problems = [];
  const stages = data?.stages;
  if (!Array.isArray(stages) || stages.length === 0) return { problems: ['no stages listed'], summary: { stages: 0, covered: 0 } };
  const seen = new Set();
  const staleSkills = new Set(stale.map(entry => entry.skill));
  let covered = 0;
  for (const stage of stages) {
    const before = problems.length;
    const id = stage?.id ?? '(no id)';
    if (!stage?.id || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(stage.id)) problems.push(`${id}: id must be lower-case words with hyphens`);
    if (seen.has(stage?.id)) problems.push(`${id}: duplicate stage id`);
    seen.add(stage?.id);
    if (!stage?.title) problems.push(`${id}: missing title`);
    if (!stage?.check || !String(stage.check).trim()) problems.push(`${id}: missing check`);
    const skills = Array.isArray(stage?.skills) ? stage.skills : [];
    if (!skills.length && !stage?.loop) problems.push(`${id}: no skill and no loop covers this stage`);
    if (stage?.loop && !fs.existsSync(path.join(root, stage.loop))) problems.push(`${id}: loop file does not exist: ${stage.loop}`);
    for (const skill of skills) {
      if (!fs.existsSync(path.join(root, 'skills', skill, 'SKILL.md'))) { problems.push(`${id}: skill does not exist: ${skill}`); continue; }
      if (recordedRuns(root, skill) === 0) problems.push(`${id}: skill has no recorded passing run: ${skill}`);
      else if (fresh && staleSkills.has(skill)) problems.push(`${id}: skill has out-of-date recordings: ${skill}`);
    }
    if (!stage?.approver) problems.push(`${id}: missing approver`);
    else if (!fs.existsSync(path.join(root, 'docs', 'personas', `${stage.approver}.json`))) problems.push(`${id}: approver persona does not exist: ${stage.approver}`);
    if (problems.length === before) covered++;
  }
  return { problems, summary: { stages: stages.length, covered } };
}

function main() {
  const args = process.argv.slice(2);
  const option = name => { const i = args.indexOf(name); return i === -1 ? undefined : args[i + 1]; };
  const root = path.resolve(option('--root') ?? here);
  const file = path.resolve(option('--file') ?? path.join(root, 'docs', 'lifecycle-coverage.json'));
  if (!fs.existsSync(file)) { console.error(`Not found: ${file}`); process.exit(2); }
  let data;
  try { data = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (error) { console.error(`${file}: ${error.message}`); process.exit(2); }
  const fresh = args.includes('--fresh');
  const { problems, summary } = checkCoverage(data, { root, fresh, stale: fresh ? staleRecordings(root) : [] });
  if (args.includes('--json')) console.log(JSON.stringify({ ...summary, problems }, null, 2));
  else {
    console.log(`Lifecycle coverage: ${summary.covered} of ${summary.stages} stages covered.`);
    for (const problem of problems) console.log(`  ${problem}`);
  }
  process.exit(problems.length ? 1 : 0);
}

if (process.argv[1] && fs.realpathSync(fileURLToPath(import.meta.url)) === fs.realpathSync(process.argv[1])) main();
