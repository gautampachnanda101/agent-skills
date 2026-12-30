#!/usr/bin/env node
/**
 * Keeps the "Verified with (current recording)" column of docs/skills/index.md
 * in step with the recordings, so it cannot name a model that no longer holds
 * a skill's evidence.
 *
 *   node scripts/skill-evidence.mjs           check; exit 1 and show the fix if it drifted
 *   node scripts/skill-evidence.mjs --write   rewrite the column
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { skillDigest, skillVersion, staleness } from './agent-evals.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const indexFile = path.join(root, 'docs', 'skills', 'index.md');

export function modelLabel(recording) {
  if (recording.agent === 'claude-code' && /opus/i.test(recording.model ?? '')) return 'Claude Code / Opus 5.5';
  // Ollama names a hosted model "<name>:cloud" when a local daemon forwards to
  // it; it is the same model as "<name>" called on the hosted API.
  const model = recording.model ? recording.model.replace(/:cloud$/, '') : 'unknown model';
  return `${recording.agent ?? 'unknown agent'} / ${model}`;
}

/** The recordings' models for one skill, as { label: cases }. */
export function recordedModels(skill, skillsRoot = path.join(root, 'skills')) {
  const dir = path.join(skillsRoot, skill, 'tests', 'agent-transcripts');
  const counts = {};
  if (!fs.existsSync(dir)) return counts;
  const skillFile = path.join(skillsRoot, skill, 'SKILL.md');
  const currentDigest = fs.existsSync(skillFile) ? skillDigest(skill, skillsRoot) : undefined;
  const currentVersion = fs.existsSync(skillFile) ? skillVersion(skill, skillsRoot) : undefined;
  for (const file of fs.readdirSync(dir).filter(name => name.endsWith('.json'))) {
    const recording = JSON.parse(fs.readFileSync(path.join(dir, file), 'utf8'));
    if (currentDigest && staleness(recording.skill_version, currentVersion, true, recording.skill_digest, currentDigest)) continue;
    if (!recording.pass_rate ||
        !Number.isInteger(recording.pass_rate.passed) ||
        !Number.isInteger(recording.pass_rate.runs) ||
        recording.pass_rate.runs < 1 ||
        recording.pass_rate.passed !== recording.pass_rate.runs) continue;
    const label = modelLabel(recording);
    counts[label] = (counts[label] ?? 0) + 1;
  }
  return counts;
}

export function evidenceCell(counts) {
  const entries = Object.entries(counts).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  if (!entries.length) return 'Unverified: no model recordings';
  return entries.map(([label, cases]) => `${label} (${cases} ${cases === 1 ? 'case' : 'cases'})`).join('; ');
}

/** Rewrites the last cell of each skill row after the "Levels and owners" heading. */
export function renderIndex(text, cellFor = skill => evidenceCell(recordedModels(skill))) {
  const marker = text.indexOf('## Levels and owners');
  if (marker === -1) throw new Error('docs/skills/index.md has no "Levels and owners" section');
  const head = text.slice(0, marker);
  const tail = text.slice(marker).split('\n').map(line => {
    const match = /^\| \[([a-z0-9-]+)\]\([^)]*\) \|/.exec(line);
    if (!match) return line;
    const cells = line.replace(/^\| /, '').replace(/ \|$/, '').split(' | ');
    if (cells.length !== 5) return line;
    cells[4] = cellFor(match[1]);
    return `| ${cells.join(' | ')} |`;
  });
  return head + tail.join('\n');
}

function main() {
  const current = fs.readFileSync(indexFile, 'utf8');
  const expected = renderIndex(current);
  if (process.argv.includes('--write')) {
    fs.writeFileSync(indexFile, expected);
    console.log('docs/skills/index.md updated');
    return;
  }
  if (expected === current) {
    console.log('skill-evidence: the verified-with column matches the recordings');
    return;
  }
  const had = current.split('\n');
  for (const [index, line] of expected.split('\n').entries()) {
    if (line !== had[index]) console.error(`line ${index + 1} should read:\n${line}`);
  }
  console.error('Run node scripts/skill-evidence.mjs --write');
  process.exit(1);
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url))) main();
