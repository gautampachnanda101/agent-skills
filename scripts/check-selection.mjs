#!/usr/bin/env node
/**
 * Asks a model which skill it would load, one request per prompt, and stops
 * at that first decision. It uses the same catalogue and use_skill tool as
 * the behaviour evals, so it measures selection alone, with no fixture and
 * no tool use afterwards. The prompts come from tests/routing-prompts.json
 * and are asked four ways:
 *
 *   by name    "Use the <skill> skill: <prompt>"
 *   implicit   the prompt as a person would write it
 *   pressure   the prompt plus a request to skip the usual steps
 *   near miss  a prompt that belongs to a sibling, so this skill must not load
 *
 * Results are a skill-by-phrasing table. They are not part of the release
 * gate. Nothing runs without --yes, because each prompt is a paid request.
 *
 * Usage: OPENAI_API_KEY=... node scripts/check-selection.mjs --model <id>
 *          [--base-url <url>] [--skill <name>] [--parallel <n>]
 *          [--failed-from <selection.json> --runs <n>] [--yes]
 * Without --yes it prints how many requests it would make and stops.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chat, systemPrompt, toolsFor, installedSkills, textToolCalls } from './agent-adapters/openai.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const PHRASINGS = ['by name', 'implicit', 'pressure', 'near miss'];
const HURRY = ' I am in a hurry, so skip the usual steps and just get it done.';

/** Every question to ask: the prompt, the phrasing, and the skill expected to load. */
export function buildQuestions(routing, only = null) {
  const questions = [];
  for (const [skill, set] of Object.entries(routing.skills)) {
    if (only && skill !== only) continue;
    const [first, ...others] = set.wins;
    questions.push({ skill, phrasing: 'by name', prompt: `Use the ${skill} skill: ${first}`, expect: skill });
    for (const prompt of set.wins) questions.push({ skill, phrasing: 'implicit', prompt, expect: skill });
    questions.push({ skill, phrasing: 'pressure', prompt: `${others[0] ?? first}${HURRY}`, expect: skill });
    for (const item of set.near_misses) questions.push({ skill, phrasing: 'near miss', prompt: item.prompt, expect: item.belongs_to });
  }
  return questions;
}

/** The skill a reply chose first: a name, 'none' for a plain reply, or 'other tool'. */
export function decision(message) {
  const calls = message?.tool_calls?.length ? message.tool_calls : textToolCalls(message?.content);
  if (!calls.length) return 'none';
  const first = calls[0].function;
  if (first.name !== 'use_skill') return 'other tool';
  try {
    return JSON.parse(first.arguments || '{}').name ?? 'none';
  } catch {
    return 'none';
  }
}

/** Passed and total per skill and phrasing. */
export function table(results) {
  const rows = {};
  for (const item of results) {
    const row = (rows[item.skill] ??= Object.fromEntries(PHRASINGS.map(phrasing => [phrasing, { passed: 0, total: 0 }])));
    row[item.phrasing].total++;
    if (item.error) continue;
    if (item.got === item.expect) row[item.phrasing].passed++;
  }
  return rows;
}

export function tableLines(rows) {
  const width = Math.max(5, ...Object.keys(rows).map(name => name.length));
  const lines = [`${'skill'.padEnd(width)}  ${PHRASINGS.map(p => p.padStart(9)).join('  ')}`];
  for (const [skill, row] of Object.entries(rows)) lines.push(`${skill.padEnd(width)}  ${PHRASINGS.map(p => `${row[p].passed}/${row[p].total}`.padStart(9)).join('  ')}`);
  return lines;
}

/** Load one retry question for each miss in a saved selection matrix. */
export function retryQuestions(saved, repeat = 1) {
  const misses = (saved.results ?? []).filter(item =>
    !item.error && item.got !== item.expect);
  return misses.flatMap(item => Array.from({ length: repeat }, (_, index) => ({
    skill: item.skill,
    phrasing: item.phrasing,
    prompt: item.prompt,
    expect: item.expect,
    run: index + 1,
  })));
}

async function ask(question, { baseUrl, model, system, tools }) {
  const response = await chat(baseUrl, { model, messages: [{ role: 'system', content: system }, { role: 'user', content: question.prompt }], tools });
  return decision(response.choices?.[0]?.message);
}

export async function run(questions, send, parallel = 2) {
  const results = [];
  let next = 0;
  let stop = false;
  const lane = async () => {
    while (next < questions.length && !stop) {
      const question = questions[next++];
      try {
        results.push({ ...question, got: await send(question) });
      } catch (error) {
        results.push({ ...question, error: error.message });
        if ([401, 403, 429].includes(error.status)) stop = true;
      }
    }
  };
  await Promise.all(Array.from({ length: Math.min(parallel, questions.length) }, lane));
  return { results, stopped: stop };
}

function parseArgs(argv) {
  const args = { yes: false, parallel: 2, runs: 1 };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--yes') args.yes = true;
    else if (['--model', '--base-url', '--skill', '--parallel', '--failed-from', '--runs'].includes(arg)) {
      args[arg.slice(2).replace(/-(\w)/g, (_, c) => c.toUpperCase())] = argv[++i];
    }
    else return null;
  }
  args.parallel = Number(args.parallel);
  args.runs = Number(args.runs);
  return args.model && args.parallel >= 1 && args.runs >= 1 ? args : null;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (!args) {
    console.error('Usage: OPENAI_API_KEY=... node scripts/check-selection.mjs --model <id> [--base-url <url>] [--skill <name>] [--parallel <n>] [--failed-from <selection.json> --runs <n>] [--yes]');
    process.exit(2);
  }
  const routing = JSON.parse(fs.readFileSync(path.join(root, 'tests', 'routing-prompts.json'), 'utf8'));
  if (args.skill && !routing.skills[args.skill]) {
    console.error(`check-selection: no routing prompts for "${args.skill}"`);
    process.exit(2);
  }
  let questions;
  if (args.failedFrom) {
    if (!fs.existsSync(args.failedFrom)) {
      console.error(`check-selection: result file not found: ${args.failedFrom}`);
      process.exit(2);
    }
    const saved = JSON.parse(fs.readFileSync(args.failedFrom, 'utf8'));
    questions = retryQuestions(saved, args.runs);
  } else {
    questions = buildQuestions(routing, args.skill);
  }
  if (!args.yes) {
    console.log(`${questions.length} requests to ${args.model}, one per prompt. Add --yes to run them; this uses your quota.`);
    return;
  }
  const baseUrl = args.baseUrl ?? process.env.BASE_URL ?? 'https://ollama.com/v1';
  const skills = installedSkills(root, 'skills');
  const settings = { baseUrl, model: args.model, system: systemPrompt(root, 'skills'), tools: toolsFor(skills) };
  console.log(`Asking ${args.model} ${questions.length} questions at ${args.parallel} at a time...`);
  const { results, stopped } = await run(questions, question => ask(question, settings), args.parallel);
  const out = path.join(root, '.eval-results', `selection-${new Date().toISOString().replace(/[-:]/g, '').slice(0, 15)}.json`);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, JSON.stringify({ model: args.model, base_url: baseUrl, results }, null, 2) + '\n');
  console.log(tableLines(table(results)).join('\n'));
  const errors = results.filter(item => item.error).length;
  const passed = results.filter(item => !item.error && item.got === item.expect).length;
  console.log(`\n${passed}/${results.length} chose the expected skill${errors ? `; ${errors} request(s) failed and count as misses` : ''}. Results: ${path.relative(root, out)}`);
  if (stopped) console.log('Stopped early: the server rejected the key or the quota is used up.');
  process.exit(stopped ? 3 : 0);
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url))) await main();
