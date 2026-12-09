#!/usr/bin/env node
/**
 * Checks skill routing with no model. Every skill description is turned into
 * a TF-IDF vector, and each prompt in tests/routing-prompts.json is ranked
 * against all of them:
 *
 *   wins         the skill's own description should rank first
 *   near misses  the sibling named in belongs_to should rank above the skill
 *
 * It also lists the closest pairs of descriptions, which are the pairs most
 * likely to be confused. This is a lexical proxy: it catches descriptions
 * that overlap or drift apart, but only a model run shows what an assistant
 * really chooses. The floor in the prompts file is set from the first
 * measurement, and a drop below it fails.
 *
 * Usage: node scripts/check-routing.mjs [--verbose] [--pairs <n>]
 * Exits 1 on a missing prompt set, an unknown sibling, or a drop below the
 * floor; 2 on bad usage.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MIN_WINS = 4;
const MIN_NEAR_MISSES = 2;

const STOP = new Set(('a an and are as at be but by for from has have how i if in into is it its me my not of on or our so than that the their then there these this to up use used using we what when which who will with you your').split(' '));

export function tokens(text) {
  return String(text).toLowerCase().replace(/[^a-z0-9]+/g, ' ').split(' ')
    .filter(word => word.length > 2 && !STOP.has(word))
    .map(word => word.replace(/(ies)$/, 'y').replace(/(ing|ed|es|s)$/, ''));
}

export function descriptionOf(skillDir) {
  const text = fs.readFileSync(path.join(skillDir, 'SKILL.md'), 'utf8');
  const found = /^description:\s*([\s\S]*?)(?=^[\w-]+:|^---)/m.exec(text);
  return found ? found[1].replace(/\s+/g, ' ').replace(/^["'>|-]\s*/, '').replace(/["']$/, '').trim() : '';
}

/** One TF-IDF vector per document, as a Map from term to weight. */
export function vectors(documents) {
  const counts = documents.map(doc => {
    const tf = new Map();
    for (const term of tokens(doc)) tf.set(term, (tf.get(term) ?? 0) + 1);
    return tf;
  });
  const df = new Map();
  for (const tf of counts) for (const term of tf.keys()) df.set(term, (df.get(term) ?? 0) + 1);
  const idf = term => Math.log((1 + documents.length) / (1 + (df.get(term) ?? 0))) + 1;
  const weigh = tf => new Map([...tf].map(([term, n]) => [term, (1 + Math.log(n)) * idf(term)]));
  return {
    docs: counts.map(weigh),
    query: text => {
      const tf = new Map();
      for (const term of tokens(text)) tf.set(term, (tf.get(term) ?? 0) + 1);
      return weigh(tf);
    },
  };
}

export function cosine(a, b) {
  let dot = 0;
  for (const [term, weight] of a) dot += weight * (b.get(term) ?? 0);
  const norm = v => Math.sqrt([...v.values()].reduce((sum, w) => sum + w * w, 0));
  const divisor = norm(a) * norm(b);
  return divisor ? dot / divisor : 0;
}

export function measure(descriptions, prompts) {
  const names = Object.keys(descriptions);
  const { docs, query } = vectors(names.map(name => `${name.replace(/-/g, ' ')} ${descriptions[name]}`));
  const rank = prompt => {
    const q = query(prompt);
    return names.map((name, index) => ({ name, score: cosine(q, docs[index]) })).sort((x, y) => y.score - x.score || x.name.localeCompare(y.name));
  };
  const problems = [];
  const missed = [];
  let wins = 0, winTotal = 0, near = 0, nearTotal = 0;
  for (const name of names) {
    const set = prompts.skills?.[name];
    if (!set) { problems.push(`${name}: no routing prompts in tests/routing-prompts.json`); continue; }
    if ((set.wins ?? []).length < MIN_WINS) problems.push(`${name}: needs at least ${MIN_WINS} prompts it must win`);
    if ((set.near_misses ?? []).length < MIN_NEAR_MISSES) problems.push(`${name}: needs at least ${MIN_NEAR_MISSES} near misses`);
    for (const prompt of set.wins ?? []) {
      winTotal++;
      const [first] = rank(prompt);
      if (first.name === name) wins++;
      else missed.push({ skill: name, kind: 'win', prompt, got: first.name });
    }
    for (const item of set.near_misses ?? []) {
      if (!descriptions[item.belongs_to] || item.belongs_to === name) { problems.push(`${name}: near miss belongs to "${item.belongs_to}", which is not another skill`); continue; }
      nearTotal++;
      const order = rank(item.prompt).map(entry => entry.name);
      if (order.indexOf(item.belongs_to) < order.indexOf(name)) near++;
      else missed.push({ skill: name, kind: 'near miss', prompt: item.prompt, got: order[0], wanted: item.belongs_to });
    }
  }
  for (const name of Object.keys(prompts.skills ?? {})) if (!descriptions[name]) problems.push(`${name}: has prompts but no skill`);
  const pairs = [];
  for (let i = 0; i < names.length; i++) for (let j = i + 1; j < names.length; j++) pairs.push({ a: names[i], b: names[j], similarity: cosine(docs[i], docs[j]) });
  pairs.sort((x, y) => y.similarity - x.similarity);
  return {
    problems, missed, pairs,
    wins: { passed: wins, total: winTotal, rate: winTotal ? wins / winTotal : 0 },
    nearMisses: { passed: near, total: nearTotal, rate: nearTotal ? near / nearTotal : 0 },
  };
}

export function floorProblems(result, floor) {
  const problems = [];
  if (!floor) return ['tests/routing-prompts.json has no floor; set one from the first measurement'];
  if (result.wins.rate + 1e-9 < floor.wins) problems.push(`wins fell to ${(result.wins.rate * 100).toFixed(1)}%, below the floor ${(floor.wins * 100).toFixed(1)}%`);
  if (result.nearMisses.rate + 1e-9 < floor.nearMisses) problems.push(`near misses fell to ${(result.nearMisses.rate * 100).toFixed(1)}%, below the floor ${(floor.nearMisses * 100).toFixed(1)}%`);
  return problems;
}

export function loadDescriptions(rootDir = root) {
  const dir = path.join(rootDir, 'skills');
  return Object.fromEntries(fs.readdirSync(dir).filter(name => fs.existsSync(path.join(dir, name, 'SKILL.md'))).sort()
    .map(name => [name, descriptionOf(path.join(dir, name))]));
}

function main() {
  const args = process.argv.slice(2);
  const verbose = args.includes('--verbose');
  const at = args.indexOf('--pairs');
  const count = at === -1 ? 5 : Number(args[at + 1]);
  const rest = args.filter((arg, index) => arg !== '--verbose' && arg !== '--pairs' && index !== at + 1);
  if (rest.length || !(count >= 0)) {
    console.error('Usage: node scripts/check-routing.mjs [--verbose] [--pairs <n>]');
    process.exit(2);
  }
  const prompts = JSON.parse(fs.readFileSync(path.join(root, 'tests', 'routing-prompts.json'), 'utf8'));
  const result = measure(loadDescriptions(), prompts);
  const problems = [...result.problems, ...floorProblems(result, prompts.floor)];
  const pct = part => `${part.passed}/${part.total} (${(part.rate * 100).toFixed(1)}%)`;
  console.log(`Prompts a skill must win, ranked first: ${pct(result.wins)}`);
  console.log(`Near misses ranked to the right sibling: ${pct(result.nearMisses)}`);
  console.log(`Closest descriptions:\n${result.pairs.slice(0, count).map(pair => `  ${pair.similarity.toFixed(2)}  ${pair.a} / ${pair.b}`).join('\n')}`);
  if (verbose) for (const item of result.missed) console.log(`  ${item.kind} for ${item.skill} went to ${item.got}${item.wanted ? ` (wanted ${item.wanted})` : ''}: ${item.prompt}`);
  for (const problem of problems) console.log(`routing: ${problem}`);
  process.exit(problems.length ? 1 : 0);
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url))) main();
