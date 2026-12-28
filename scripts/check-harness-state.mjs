#!/usr/bin/env node
/**
 * Checks harness state files: the record, committed with a change, of which
 * stages ran and who approved them.
 *
 * Fails when:
 *   - a state file names a workflow or track that does not exist, or a stage
 *     the workflow does not have
 *   - a stage is done but an earlier stage it needs is not done or skipped
 *   - a stage is skipped that the track does not skip
 *   - a gate stage is done with no author, no approver or no approval time, or
 *     the approver is the author or looks like an assistant
 *   - a stage with a reviewer rule was reviewed by its author
 *   - a done stage names no artifact, or the artifact file is missing
 *   - a gate stage's artifact changed after approval (its recorded SHA-256
 *     no longer matches), so it needs approving again
 *   - a baseline gate is marked passed with no evidence
 *   - a fast-track change lacks severity, impact, merge time or review date,
 *     sets a review date later than its window allows, is not allowed for its
 *     severity, has an overdue follow-up review, or comes after another
 *     fast-track change whose follow-up review is overdue
 *
 * Usage:
 *   node scripts/check-harness-state.mjs [--root DIR] [--harness DIR]
 *        [--today YYYY-MM-DD] <state.md>...
 * Exits 1 when a check fails. `--today` exists for tests; otherwise the date
 * is read once, only to judge overdue reviews, and is never written anywhere.
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  BASELINE_GATES, CEILING_DAYS, addWorkingDays, isoDate, readHarnessFile, readWorkflow, reviewWindowDays,
} from './harness-lib.mjs';

const ASSISTANT = /assistant|claude|copilot|gpt|cursor|kiro|cline|agent|\bbot\b|\[bot\]/i;
const STATUSES = new Set(['open', 'in-progress', 'done', 'skipped']);
const asList = v => (Array.isArray(v) ? v : []);
const date = v => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}/.test(v) ? new Date(`${v.slice(0, 10)}T00:00:00Z`) : null);

function sha256(file) {
  return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
}

// A stage that reviews work, by its skill or an explicit field, is not done by the author.
const reviewedByOther = def => def.reviewer === 'not-author' || /review/.test(def.skill ?? '');

function checkApproval(label, stage, problems) {
  if (!stage.author) problems.push(`${label} is done with no author`);
  if (!stage.approved_by || !stage.approved_at) problems.push(`${label} passed its gate with no approver or no approval time`);
  else if (ASSISTANT.test(stage.approved_by)) problems.push(`${label} was approved by "${stage.approved_by}", which looks like an assistant; a person approves`);
  else if (stage.approved_by === stage.author) problems.push(`${label} was approved by its own author`);
}

function checkArtifact(label, stage, def, root, problems) {
  if (!stage.artifact) { problems.push(`${label} is done but names no artifact`); return; }
  const file = path.resolve(root, stage.artifact);
  if (!fs.existsSync(file)) { problems.push(`${label} is done but its artifact ${stage.artifact} is missing`); return; }
  if (!def.gate) return;
  if (!stage.artifact_sha256) problems.push(`${label} records no SHA-256 for ${stage.artifact}, so a later edit could not be seen`);
  else if (stage.artifact_sha256 !== sha256(file)) problems.push(`${label}: ${stage.artifact} changed after approval; approve it again`);
}

function checkStage(name, stage, def, root, problems) {
  const label = `${name}: stage "${stage.id}"`;
  if (!STATUSES.has(stage.status)) problems.push(`${label} has status "${stage.status}"`);
  if (stage.status !== 'done') return;
  if (def.gate) checkApproval(label, stage, problems);
  if (reviewedByOther(def) && stage.reviewer && stage.reviewer === stage.author) {
    problems.push(`${label} was reviewed by its author`);
  }
  checkArtifact(label, stage, def, root, problems);
}

function checkFastTrack(name, data, today, problems) {
  for (const field of ['severity', 'impact', 'merged_at', 'review_due']) {
    if (!data[field]) problems.push(`${name}: a fast-track change needs "${field}"`);
  }
  if (!data.severity || !data.impact || !data.merged_at || !data.review_due) return null;
  const window = reviewWindowDays(data.severity, data.impact);
  if (window === null) { problems.push(`${name}: the fast track is not allowed for severity "${data.severity}"`); return null; }
  const merged = date(data.merged_at);
  const due = date(data.review_due);
  if (!merged || !due) { problems.push(`${name}: merged_at and review_due must be dates (YYYY-MM-DD)`); return null; }
  const latest = addWorkingDays(merged, Math.min(window, CEILING_DAYS));
  if (due > latest) problems.push(`${name}: review_due ${data.review_due} is later than the ${window}-working-day window allows (${isoDate(latest)})`);
  if (!data.review_done_at && today > isoDate(due)) {
    problems.push(`${name}: the follow-up review was due ${data.review_due} and is overdue`);
    return data.work;
  }
  return null;
}

function checkBaseline(name, baseline, problems) {
  for (const gate of asList(baseline)) {
    if (!BASELINE_GATES.includes(gate?.gate)) { problems.push(`${name}: unknown baseline gate "${gate?.gate}"`); continue; }
    if (gate.status === 'passed' && !gate.evidence) problems.push(`${name}: baseline gate "${gate.gate}" is passed with no evidence`);
  }
}

function checkOrder(name, defs, byId, skipped, problems) {
  let blocker = null;
  for (const def of defs) {
    if (skipped.has(def.id)) continue;
    if (byId.get(def.id)?.status === 'done') {
      if (blocker) problems.push(`${name}: stage "${def.id}" is done but "${blocker}" before it is not`);
    } else if (!blocker) blocker = def.id;
  }
}

function checkStages(name, data, workflow, track, root, problems) {
  const defs = asList(workflow.data.stages);
  const skipped = new Set(asList(track.data.skip));
  const byId = new Map();
  for (const stage of asList(data.stages)) {
    const def = defs.find(d => d.id === stage?.id);
    if (!def) { problems.push(`${name}: stage "${stage?.id}" is not in the ${data.workflow} workflow`); continue; }
    byId.set(stage.id, stage);
    if (stage.status === 'skipped' && !skipped.has(stage.id)) problems.push(`${name}: stage "${stage.id}" is skipped, but the ${data.track} track does not skip it`);
    checkStage(name, stage, def, root, problems);
  }
  checkOrder(name, defs, byId, skipped, problems);
}

export function checkState(file, { root, harness, today }) {
  const problems = [];
  const name = path.relative(root, file);
  const read = readHarnessFile(file);
  if (read.error) return { problems: [`${name}: ${read.error}`], overdue: null, data: {} };
  const { data } = read;
  for (const field of ['work', 'workflow', 'track', 'started', 'stages']) {
    if (data[field] === undefined || data[field] === null) problems.push(`${name}: missing "${field}"`);
  }
  const workflow = data.workflow && readWorkflow(root, data.workflow);
  const track = data.track && readHarnessFile(path.join(harness, 'tracks', `${data.track}.md`));
  if (workflow?.error) problems.push(`${name}: workflow "${data.workflow}" is not in the harness`);
  if (track?.error) problems.push(`${name}: track "${data.track}" is not in the harness`);
  if (workflow?.data && track?.data) checkStages(name, data, workflow, track, root, problems);
  checkBaseline(name, data.baseline, problems);
  const fast = data.track === 'security-patch' || data.severity;
  const overdue = fast ? checkFastTrack(name, data, today, problems) : null;
  return { problems, overdue, data };
}

export function check({ files, root = process.cwd(), harness = path.join(root, 'harness'), today = isoDate(new Date()) }) {
  const results = files.map(f => checkState(path.resolve(f), { root, harness, today }));
  const problems = results.flatMap(r => r.problems);
  const blockers = results.map(r => r.overdue).filter(Boolean);
  results.forEach((r, i) => {
    if (r.data.track === 'security-patch' && !r.data.merged_at && blockers.length > 0) {
      problems.push(`${path.relative(root, path.resolve(files[i]))}: blocked until the overdue follow-up review of ${blockers.join(', ')} is done`);
    }
  });
  return problems;
}

function main(argv) {
  const opts = {};
  const files = [];
  for (let i = 0; i < argv.length; i++) {
    if (['--root', '--harness', '--today'].includes(argv[i])) {
      if (argv[i + 1] === undefined) { console.error('Missing value for ' + argv[i]); return 2; }
      opts[argv[i].slice(2)] = argv[++i];
    } else files.push(argv[i]);
  }
  if (files.length === 0) {
    console.error('Usage: check-harness-state.mjs [--root DIR] [--harness DIR] [--today YYYY-MM-DD] <state.md>...');
    return 2;
  }
  if (opts.root) opts.root = path.resolve(opts.root);
  if (opts.harness) opts.harness = path.resolve(opts.harness);
  const problems = check({ files, ...opts });
  if (problems.length === 0) { console.log('Harness state: 0 problem(s).'); return 0; }
  problems.forEach(p => console.log(`- ${p}`));
  console.log(`Harness state: ${problems.length} problem(s).`);
  return 1;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) process.exit(main(process.argv.slice(2)));
