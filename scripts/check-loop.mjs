#!/usr/bin/env node
/**
 * Checks the loop log in harness state files. The log is the count of rounds:
 * the checker reads it, not the model's claim about how many rounds ran.
 *
 * A log entry looks like:
 *   log:
 *     - { loop: fix, stage: implement, round: 1, result: failed, failure: "test x fails" }
 *     - { loop: review, stage: review, round: 1, author: Sam, reviewer: Kim, result: disagreed, finding: F1 }
 *     - { loop: fix, stage: implement, result: escalated }
 *
 * Fails when, for one loop on one stage:
 *   - rounds are not numbered 1, 2, 3 in order, or go past the round limit
 *     (the track's limit, or the loop file's)
 *   - the same failure appears twice in a row and the loop did not escalate
 *     to a person before another round
 *   - the limit was reached with the work still failing and the loop did not
 *     escalate
 *   - in the review loop, a reviewer is the author, or the same finding was
 *     disputed twice with no escalation
 *   - a loop kept going after a person stopped it, or a stop names no person
 *     or an assistant
 *   - a lifecycle entry (feedback) has no `origin` link to the work it came from
 *   - a scheduled entry wrote any file (it is read-only) or ran more than one
 *     round
 *
 * Usage:
 *   node scripts/check-loop.mjs [--root DIR] [--harness DIR] <state.md>...
 * Exits 1 when a check fails.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { LOOPS, readHarnessFile } from './harness-lib.mjs';

const ASSISTANT = /assistant|claude|copilot|gpt|cursor|kiro|cline|agent|\bbot\b|\[bot\]/i;
const asList = v => (Array.isArray(v) ? v : []);
const TERMINAL = ['escalated', 'stopped'];

function limitFor(loop, track, harness) {
  const fromTrack = track?.data?.loops?.[loop]?.rounds;
  if (Number.isInteger(fromTrack)) return fromTrack;
  const file = readHarnessFile(path.join(harness, 'loops', `${loop}.md`));
  return Number.isInteger(file.data?.rounds) ? file.data.rounds : null;
}

function checkGroup(name, key, entries, limit, problems) {
  const label = `${name}: ${key}`;
  const rounds = entries.filter(e => !TERMINAL.includes(e.result));
  const loop = entries[0].loop;
  if (loop !== 'lifecycle') rounds.forEach((e, i) => {
    if (e.round !== i + 1) problems.push(`${label}: round ${e.round} is out of order (expected ${i + 1})`);
  });
  if (limit !== null && rounds.length > limit) problems.push(`${label}: ${rounds.length} rounds ran, past the limit of ${limit}`);
  const stop = entries.findIndex(e => e.result === 'stopped');
  if (stop >= 0) {
    const by = entries[stop].by;
    if (!by) problems.push(`${label}: a stop names no person`);
    else if (ASSISTANT.test(by)) problems.push(`${label}: stopped by "${by}", which looks like an assistant; a person stops a loop`);
    if (stop < entries.length - 1) problems.push(`${label}: the loop kept going after it was stopped`);
  }
  const escalatedAt = entries.findIndex(e => e.result === 'escalated');
  if (loop === 'fix') {
    rounds.forEach((e, i) => {
      const prev = rounds[i - 1];
      if (i > 0 && e.result === 'failed' && prev.result === 'failed' && e.failure && e.failure === prev.failure) {
        const next = entries.indexOf(e) + 1;
        const escalated = entries[next]?.result === 'escalated';
        if (!escalated) problems.push(`${label}: the same failure came twice in a row (round ${prev.round} and ${e.round}) and the loop did not escalate`);
      }
    });
  }
  if (loop === 'review') {
    for (const e of rounds) {
      if (e.reviewer && e.reviewer === e.author) problems.push(`${label}: round ${e.round} was reviewed by its author`);
    }
    const disputed = {};
    rounds.forEach(e => {
      if (e.result === 'disagreed' && e.finding) disputed[e.finding] = (disputed[e.finding] ?? 0) + 1;
    });
    for (const [finding, count] of Object.entries(disputed)) {
      if (count >= 2 && escalatedAt < 0) problems.push(`${label}: finding ${finding} was disputed ${count} times and the loop did not escalate`);
    }
  }
  if (loop === 'fix' || loop === 'review') {
    const done = loop === 'fix' ? 'passed' : 'accepted';
    const last = rounds[rounds.length - 1];
    if (limit !== null && rounds.length === limit && last.result !== done && escalatedAt < 0 && stop < 0) {
      problems.push(`${label}: the limit of ${limit} rounds was reached without a result and the loop did not escalate`);
    }
  }
  if (loop === 'lifecycle') {
    for (const e of entries) if (!e.origin) problems.push(`${label}: a feedback entry has no "origin" link to the work it came from`);
  }
  if (loop === 'scheduled') {
    if (rounds.length > 1) problems.push(`${label}: a scheduled check runs once per run, not ${rounds.length} times`);
    for (const e of rounds) if (asList(e.wrote).length > 0) problems.push(`${label}: a scheduled check is read-only but wrote ${asList(e.wrote).join(', ')}`);
  }
}

export function checkLog(file, { root, harness }) {
  const name = path.relative(root, file);
  const read = readHarnessFile(file);
  if (read.error) return [`${name}: ${read.error}`];
  const problems = [];
  const track = typeof read.data.track === 'string' ? readHarnessFile(path.join(harness, 'tracks', `${read.data.track}.md`)) : null;
  const groups = new Map();
  for (const entry of asList(read.data.log)) {
    if (!LOOPS.includes(entry?.loop)) { problems.push(`${name}: log entry names unknown loop "${entry?.loop}"`); continue; }
    const key = `${entry.loop} loop on "${entry.stage ?? 'the work'}"`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(entry);
  }
  for (const [key, entries] of groups) {
    checkGroup(name, key, entries, limitFor(entries[0].loop, track, harness), problems);
  }
  return problems;
}

export function check({ files, root = process.cwd(), harness = path.join(root, 'harness') }) {
  return files.flatMap(f => checkLog(path.resolve(f), { root, harness }));
}

function main(argv) {
  const opts = {};
  const files = [];
  for (let i = 0; i < argv.length; i++) {
    if (['--root', '--harness'].includes(argv[i])) {
      if (argv[i + 1] === undefined) { console.error(`Missing value for ${argv[i]}`); return 2; }
      opts[argv[i].slice(2)] = path.resolve(argv[++i]);
    } else files.push(argv[i]);
  }
  if (files.length === 0) { console.error('Usage: check-loop.mjs [--root DIR] [--harness DIR] <state.md>...'); return 2; }
  if (!fs.existsSync(files[0])) { console.error(`No such file: ${files[0]}`); return 2; }
  const problems = check({ files, ...opts });
  if (problems.length === 0) { console.log('Loops: 0 problem(s).'); return 0; }
  problems.forEach(p => console.log(`- ${p}`));
  console.log(`Loops: ${problems.length} problem(s).`);
  return 1;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) process.exit(main(process.argv.slice(2)));
