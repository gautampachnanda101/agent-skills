#!/usr/bin/env node
/**
 * A wizard that runs behaviour-eval cases against one or more Ollama Cloud
 * models and compares them. Nothing is recorded, so release evidence is
 * unchanged. Start it with scripts/compare-eval-models.sh, which gets the key
 * from vaultx; this file needs OPENAI_API_KEY in its environment.
 *
 * Every question has a flag, so it also runs without prompts:
 *   --model <name[,name]>   models to compare (repeatable)
 *   --runs <n>              runs per case (default 3)
 *   --parallel <n>          cases to run at the same time (default 1)
 *   --skill <name>          every case of one skill
 *   --failed-from <where>   cases that did not pass every run in a saved
 *                           results.json (file, directory, or "latest")
 *   --case <skill#eval>     specific cases (repeatable, comma-separated)
 *   --list-models           print the models your account can use, then exit
 *   --record                save each passing run as a release recording
 *                           (one model only)
 *   --yes                   skip the confirmation
 * With no case flags it runs the cases whose recordings are stale or missing.
 */
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline/promises';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { staleRecordings, loadCases } from './agent-evals.mjs';
import { installTools, missingTools } from './install-tools.mjs';
import { tally } from './eval-failures.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DEFAULT_MODEL = 'deepseek-v4.1-flash';
const DEFAULT_RUNS = 3;
const DEFAULT_PARALLEL = 1;
// Measured in a 120-run deepseek-v4.1-flash run: 26 seconds per run, run one at a time.
const SECONDS_PER_RUN = 26;

const useColor = process.stdout.isTTY && process.env.NO_COLOR === undefined && process.env.TERM !== 'dumb';
const paint = (code, text) => (useColor ? `\x1b[${code}m${text}\x1b[0m` : text);
const bold = text => paint('1', text);
const cyan = text => paint('1;36', text);
const green = text => paint('32', text);
const yellow = text => paint('33', text);
const red = text => paint('31', text);
const dim = text => paint('2', text);

const HELP = `Usage: scripts/compare-eval-models.sh [options]

With no options, a wizard asks which models, how many runs, and which cases.

Options
  --model <name[,name]>  Models to compare (repeatable)
  --runs <n>             Runs per case (default ${DEFAULT_RUNS})
  --parallel <n>         Cases to run at the same time (default ${DEFAULT_PARALLEL}); lower it if
                         Ollama starts rejecting requests
  --skill <name>         Every case of one skill
  --failed-from <where>  Cases that did not pass every run for the chosen models in a
                         saved results.json: a file, its directory, or "latest"
  --case <skill#eval>    Specific cases (repeatable, comma-separated)
  --list-models          Print the models your account can use, then exit
  --record               Save each passing run to skills/*/tests/agent-transcripts/
                         as a release recording (one model only)
  --yes                  Skip the confirmation
  --skip-tools           Do not check for the pinned tools the cases run (terraform, tflint)
  --help                 Show this help

With no case options it runs the cases whose recordings are stale or missing.
The key comes from OPENAI_API_KEY; the shell wrapper asks vaultx for
vault:ollama/key (override with OLLAMA_VAULT_REF). BASE_URL overrides
https://ollama.com/v1. Results go to .eval-results/compare-<time>/.`;

const split = value => value.split(',').map(item => item.trim()).filter(Boolean);

export function parseArgs(argv) {
  const args = { help: false, listModels: false, yes: false, record: false, skipTools: false, models: [], runs: null, parallel: DEFAULT_PARALLEL, skill: null, cases: [], failedFrom: null };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    const value = () => {
      if (i + 1 >= argv.length || argv[i + 1].startsWith('--')) throw new Error(`${arg} needs a value`);
      return argv[++i];
    };
    if (arg === '--help' || arg === '-h') args.help = true;
    else if (arg === '--list-models') args.listModels = true;
    else if (arg === '--yes') args.yes = true;
    else if (arg === '--skip-tools') args.skipTools = true;
    else if (arg === '--record') args.record = true;
    else if (arg === '--model') args.models.push(...split(value()));
    else if (arg === '--case') args.cases.push(...split(value()));
    else if (arg === '--skill') args.skill = value();
    else if (arg === '--failed-from') args.failedFrom = value();
    else if (arg === '--parallel') {
      const parallel = value();
      if (!/^[1-9]\d*$/.test(parallel)) throw new Error('--parallel must be a whole number of 1 or more');
      args.parallel = Number(parallel);
    } else if (arg === '--runs') {
      const runs = value();
      if (!/^[1-9]\d*$/.test(runs)) throw new Error('--runs must be a whole number of 1 or more');
      args.runs = Number(runs);
    } else throw new Error(`unknown option ${arg}`);
  }
  return args;
}

/** Turns "1,3, name" into model names, accepting list numbers or exact names. */
export function parseSelection(input, ids) {
  const picked = [];
  for (const token of split(input.replace(/\s+/g, ','))) {
    const name = /^\d+$/.test(token) ? ids[Number(token) - 1] : token;
    if (!name || !ids.includes(name)) throw new Error(`"${token}" is not in the list`);
    if (!picked.includes(name)) picked.push(name);
  }
  if (!picked.length) throw new Error('choose at least one model');
  return picked;
}

/**
 * Runs worker(job) for every job with at most `limit` in flight. Once
 * shouldStop() is true, jobs not yet started are skipped; running ones finish.
 */
export async function runPool(jobs, limit, worker, shouldStop = () => false) {
  let next = 0;
  const lane = async () => {
    while (next < jobs.length && !shouldStop()) await worker(jobs[next++]);
  };
  await Promise.all(Array.from({ length: Math.min(limit, jobs.length) }, lane));
}

const REQUEST_FAILURE = /^(model request failed|no reply after)/;

export function summarizeRows(rows) {
  return {
    runs: rows.length,
    passed: rows.filter(row => row.passed).length,
    errored: rows.filter(row => (row.failures ?? []).some(failure => REQUEST_FAILURE.test(failure))).length,
    seconds: rows.map(row => row.seconds),
    failures: [...new Set(rows.flatMap(row => row.failures ?? []))],
  };
}

/** A case-by-model table of passed/runs, one line per case. */
export function comparisonLines(results) {
  const models = Object.keys(results);
  const names = [...new Set(models.flatMap(model => results[model].map(item => item.case)))].sort();
  const width = Math.max(4, ...names.map(name => name.length));
  const cell = (model, name) => {
    const item = results[model].find(entry => entry.case === name);
    return item ? `${item.passed}/${item.runs}` : '-';
  };
  const header = ['case'.padEnd(width), ...models.map(model => model)].join('  ');
  return [header, ...names.map(name => [name.padEnd(width), ...models.map(model => cell(model, name).padEnd(model.length))].join('  '))];
}

export function knownCases() {
  const known = [];
  for (const skill of fs.readdirSync(path.join(root, 'skills')).sort()) {
    for (const evalCase of loadCases(skill)?.evals ?? []) known.push(`${skill}#${evalCase.id}`);
  }
  return known;
}

/** Cases that did not pass every run for any of the given models in a saved results object. */
export function failedCases(results, models) {
  const failed = [];
  for (const model of models) {
    for (const item of results.models?.[model] ?? []) {
      if ((item.runs === 0 || item.passed < item.runs) && !failed.includes(item.case)) failed.push(item.case);
    }
  }
  return failed;
}

/** Saved results.json files, newest first. */
export function savedResults(resultsRoot = path.join(root, '.eval-results')) {
  if (!fs.existsSync(resultsRoot)) return [];
  return fs.readdirSync(resultsRoot)
    .filter(name => /^compare-\d{8}T\d{6}$/.test(name) && fs.existsSync(path.join(resultsRoot, name, 'results.json')))
    .sort().reverse()
    .map(name => path.join(resultsRoot, name, 'results.json'));
}

/** Resolves "latest", a results.json path, or the directory holding one. */
export function resolveResults(spec, resultsRoot = path.join(root, '.eval-results')) {
  if (spec === 'latest') {
    const latest = savedResults(resultsRoot)[0];
    if (!latest) throw new Error('no saved comparison results found in .eval-results/');
    return latest;
  }
  const file = fs.existsSync(spec) && fs.statSync(spec).isDirectory() ? path.join(spec, 'results.json') : spec;
  if (!fs.existsSync(file)) throw new Error(`no results file at ${spec}`);
  return file;
}

export async function fetchModels(baseUrl, key) {
  let response;
  try {
    response = await fetch(`${baseUrl.replace(/\/$/, '')}/models`, { headers: { authorization: `Bearer ${key}` } });
  } catch (error) {
    throw new Error(`Could not reach ${baseUrl}: ${error.cause?.code ?? error.message}`);
  }
  if (!response.ok) throw new Error(`Could not list models: HTTP ${response.status}${response.status === 401 ? ' (the key was rejected)' : ''}`);
  return ((await response.json()).data ?? []).map(item => item.id).sort();
}

function runCase(model, item, runs, baseUrl, out, record) {
  const [skill, name] = item.split('#');
  const child = spawn(process.execPath, [
    path.join(root, 'scripts', 'agent-evals.mjs'), '--agent', 'openai', '--model', model, '--base-url', baseUrl,
    '--skill', skill, '--eval', name, '--runs', String(runs), '--out', out, ...(record ? ['--record'] : []),
  ], { cwd: root, stdio: ['ignore', 'pipe', 'pipe'] });
  child.stdout.resume();
  child.stderr.resume();
  return new Promise(resolve => child.on('close', status => resolve(status)));
}

function readSummary(out) {
  const file = path.join(out, 'summary.json');
  return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : [];
}

async function main() {
  let args;
  try {
    args = parseArgs(process.argv.slice(2));
  } catch (error) {
    console.error(`compare-eval-models: ${error.message}`);
    process.exit(2);
  }
  if (args.help) {
    console.log(HELP);
    return;
  }
  if (args.record && args.models.length > 1) {
    console.error('compare-eval-models: --record works with one model, because a second model would overwrite its recordings');
    process.exit(2);
  }
  const key = process.env.OPENAI_API_KEY;
  if (!key) {
    console.error('compare-eval-models: OPENAI_API_KEY is not set. Run scripts/compare-eval-models.sh, which asks vaultx for it.');
    process.exit(2);
  }
  const baseUrl = process.env.BASE_URL ?? 'https://ollama.com/v1';
  let ids;
  try {
    ids = await fetchModels(baseUrl, key);
  } catch (error) {
    console.error(`compare-eval-models: ${error.message}`);
    process.exit(2);
  }
  if (args.listModels) {
    console.log(ids.join('\n'));
    return;
  }

  const interactive = process.stdin.isTTY && process.stdout.isTTY;
  const rl = interactive ? readline.createInterface({ input: process.stdin, output: process.stdout }) : null;
  const fail = message => {
    console.error(`compare-eval-models: ${message}`);
    process.exit(2);
  };
  const ask = async (question, fallback) => {
    const answer = (await rl.question(`${question}${fallback === undefined ? '' : dim(` [${fallback}]`)}: `)).trim();
    return answer || (fallback ?? '');
  };

  if (interactive) console.log(`\n${cyan('Compare eval models on Ollama Cloud')}\n${dim('Nothing is recorded unless you choose to record.')}\n`);

  // Models
  let models = args.models;
  if (!models.length) {
    if (!interactive) fail('--model is required without a terminal');
    console.log(bold(`1. Models available to your account (${ids.length})`));
    ids.forEach((id, index) => console.log(`  ${dim(String(index + 1).padStart(3))}  ${id}`));
    const fallback = ids.includes(DEFAULT_MODEL) ? DEFAULT_MODEL : undefined;
    for (;;) {
      try {
        models = parseSelection(await ask('Models to compare (numbers or names, comma-separated)', fallback), ids);
        break;
      } catch (error) {
        console.log(red(`  ${error.message}`));
      }
    }
  } else {
    const missing = models.filter(model => !ids.includes(model));
    if (missing.length) fail(`not available to your account: ${missing.join(', ')}. Run with --list-models.`);
  }
  if (args.record && models.length !== 1) fail('--record works with one model, because a second model would overwrite its recordings');

  // Runs
  let runs = args.runs;
  if (runs === null) {
    if (!interactive) runs = DEFAULT_RUNS;
    else {
      console.log(`\n${bold('2. Runs per case')} ${dim('(more runs show how consistent a model is)')}`);
      for (;;) {
        const answer = await ask('Runs per case', String(DEFAULT_RUNS));
        if (/^[1-9]\d*$/.test(answer)) {
          runs = Number(answer);
          break;
        }
        console.log(red('  Enter a whole number of 1 or more.'));
      }
    }
  }

  // Cases
  const known = knownCases();
  const readFailed = spec => {
    let file;
    try {
      file = resolveResults(spec);
    } catch (error) {
      fail(error.message);
    }
    const failed = failedCases(JSON.parse(fs.readFileSync(file, 'utf8')), models);
    const unknown = failed.filter(item => !known.includes(item));
    return { file, failed: failed.filter(item => known.includes(item)), unknown };
  };
  let cases;
  if (args.cases.length || args.skill || args.failedFrom) {
    cases = [...args.cases, ...(args.skill ? known.filter(item => item.startsWith(`${args.skill}#`)) : [])];
    const unknown = cases.filter(item => !known.includes(item));
    if (unknown.length) fail(`unknown case(s): ${unknown.join(', ')}`);
    if (args.skill && !cases.some(item => item.startsWith(`${args.skill}#`))) fail(`no cases for skill ${args.skill}`);
    if (args.failedFrom) {
      const { file, failed } = readFailed(args.failedFrom);
      console.log(`${failed.length} case(s) did not pass every run for ${models.join(', ')} in ${path.relative(root, file)}`);
      cases = [...new Set([...cases, ...failed])];
    }
  } else {
    const stale = staleRecordings().map(item => `${item.skill}#${item.eval}`);
    cases = stale;
    if (interactive) {
      console.log(`\n${bold('3. Cases')}`);
      console.log(`  ${dim('1')}  Stale or missing recordings (${stale.length})`);
      console.log(`  ${dim('2')}  Only cases that did not pass every run in a previous comparison`);
      console.log(`  ${dim('3')}  Every case of one skill`);
      console.log(`  ${dim('4')}  Specific cases`);
      console.log(`  ${dim('5')}  Every case (${known.length})`);
      for (;;) {
        const choice = await ask('Cases', '1');
        if (choice === '1') break;
        if (choice === '5') {
          cases = known;
          break;
        }
        if (choice === '2') {
          const saved = savedResults();
          if (!saved.length) {
            console.log(red('  No saved comparison results in .eval-results/ yet.'));
            continue;
          }
          const shown = saved.slice(0, 8).map(file => ({ file, ...readFailed(file) }));
          shown.forEach((entry, index) => {
            const data = JSON.parse(fs.readFileSync(entry.file, 'utf8'));
            const names = Object.keys(data.models ?? {}).join(', ');
            console.log(`  ${dim(String(index + 1).padStart(3))}  ${path.basename(path.dirname(entry.file))}  ${names}  ${yellow(`${entry.failed.length} not passing for ${models.join(', ')}`)}`);
          });
          const answer = await ask('Which result (number)', '1');
          const entry = shown[Number(answer) - 1];
          if (!entry) {
            console.log(red('  Not a number in the list.'));
            continue;
          }
          if (!entry.failed.length) {
            console.log(red(`  Nothing failed for ${models.join(', ')} in that result; choose another or another option.`));
            continue;
          }
          cases = entry.failed;
          break;
        }
        if (choice === '3') {
          const skills = [...new Set(known.map(item => item.split('#')[0]))];
          skills.forEach((skill, index) => console.log(`  ${dim(String(index + 1).padStart(3))}  ${skill}`));
          const answer = await ask('Skill (number or name)');
          const skill = /^\d+$/.test(answer) ? skills[Number(answer) - 1] : answer;
          if (skills.includes(skill)) {
            cases = known.filter(item => item.startsWith(`${skill}#`));
            break;
          }
          console.log(red('  Not a skill in the list.'));
        } else if (choice === '4') {
          const chosen = split(await ask('Cases (skill#eval, comma-separated)'));
          const unknown = chosen.filter(item => !known.includes(item));
          if (chosen.length && !unknown.length) {
            cases = chosen;
            break;
          }
          console.log(red(unknown.length ? `  Unknown: ${unknown.join(', ')}` : '  Enter at least one case.'));
        } else console.log(red('  Choose 1, 2, 3, 4 or 5.'));
      }
    }
  }
  if (!cases.length) {
    console.log('No cases to run.');
    rl?.close();
    return;
  }

  // Pinned tools
  if (!args.skipTools) {
    const missing = missingTools(cases);
    if (missing.length) {
      const list = missing.map(entry => `${entry.name} ${entry.version} (${entry.status})`).join(', ');
      console.log(`\n${bold('Pinned tools')}: these cases run ${list}.`);
      if (!interactive) fail(`missing pinned tools: ${list}. Run node scripts/install-tools.mjs, or pass --skip-tools to run without them`);
      const answer = await ask('Install the pinned versions into .tools/ now? (y/N)');
      if (/^y(es)?$/i.test(answer)) {
        try {
          await installTools(missing.map(entry => entry.name));
          console.log(green('  Installed.'));
        } catch (error) {
          fail(error.message);
        }
      } else console.log(yellow('  Continuing without them; results for those cases will reflect whatever is on your PATH.'));
    }
  }

  // Recording
  let record = args.record;
  if (!record && interactive && models.length === 1) {
    console.log(`\n${bold('4. Recordings')} ${dim('(optional)')}`);
    console.log(dim('  Each passing run is saved to skills/*/tests/agent-transcripts/ as release evidence for this model.'));
    console.log(dim('  The files stay uncommitted; review them with git, then commit what you want to keep.'));
    record = /^y(es)?$/i.test(await ask('Record passing runs? (y/N)'));
  }

  // Confirm
  const parallel = args.parallel;
  const total = models.length * cases.length * runs;
  const minutes = Math.ceil((total * SECONDS_PER_RUN) / parallel / 60);
  console.log(`\n${bold('Ready to run')}`);
  console.log(`  Models  ${models.join(', ')}`);
  console.log(`  Cases   ${cases.length}`);
  console.log(`  Runs    ${runs} per case`);
  console.log(`  Total   ${yellow(`${total} model runs`)} on Ollama Cloud, ${parallel} cases at a time, roughly ${minutes} minute(s) if the model keeps its pace; this uses your quota`);
  console.log(`  Record  ${record ? yellow('yes: passing runs overwrite recordings in skills/*/tests/agent-transcripts/') : 'no'}`);
  if (!args.yes) {
    if (!interactive) fail('pass --yes to run without a terminal');
    const answer = await ask('Start? (y/N)');
    if (!/^y(es)?$/i.test(answer)) {
      console.log('Cancelled; nothing was run.');
      rl.close();
      return;
    }
  }
  rl?.close();

  // Run
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\..*/, '');
  const outRoot = path.join(root, '.eval-results', `compare-${stamp}`);
  const results = Object.fromEntries(models.map(model => [model, []]));
  const save = () => fs.writeFileSync(path.join(outRoot, 'results.json'), JSON.stringify({ base_url: baseUrl, runs_per_case: runs, models: results }, null, 2) + '\n');
  fs.mkdirSync(outRoot, { recursive: true });
  console.log(`\nResults: ${outRoot}\n`);

  let stopped = false;
  const jobs = models.flatMap(model => cases.map((item, index) => ({ model, item, index })));
  const order = new Map(cases.map((item, index) => [item, index]));
  let finished = 0;
  console.log(cyan(models.join(', ')));
  await runPool(jobs, parallel, async ({ model, item }) => {
    const safe = model.replace(/[^A-Za-z0-9._-]/g, '_');
    const out = path.join(outRoot, safe, item.replace('#', '--'));
    const started = Date.now();
    const status = await runCase(model, item, runs, baseUrl, out, record);
    const summary = summarizeRows(readSummary(out));
    results[model].push({ case: item, ...summary });
    results[model].sort((a, b) => order.get(a.case) - order.get(b.case));
    save();
    finished++;
    const mark = summary.runs && summary.passed === summary.runs ? green : summary.passed ? yellow : red;
    const label = models.length > 1 ? `${item} ${dim(`(${model})`)}` : item;
    console.log(`  ${dim(`[${finished}/${jobs.length}]`)} ${label.padEnd(58)} ${mark(`${summary.passed}/${summary.runs}`)}${summary.errored ? yellow(` (${summary.errored} request failed)`) : ''} ${dim(`${Math.round((Date.now() - started) / 1000)}s`)}`);
    if (summary.passed < summary.runs) for (const failure of summary.failures.slice(0, 4)) console.log(`        ${dim('-')} ${failure}`);
    if (status === 3) {
      console.log(red('\nStopped: Ollama rejected the key or the quota is used up; cases not yet started were not run. Try a lower --parallel.'));
      stopped = true;
    }
  }, () => stopped);

  // Summary
  console.log(`\n${bold('Summary')}`);
  let allPassed = !stopped;
  for (const model of models) {
    const runsTotal = results[model].reduce((sum, item) => sum + item.runs, 0);
    const runsPassed = results[model].reduce((sum, item) => sum + item.passed, 0);
    const runsErrored = results[model].reduce((sum, item) => sum + (item.errored ?? 0), 0);
    const casesPassed = results[model].filter(item => item.runs && item.passed === item.runs).length;
    if (runsPassed !== runsTotal) allPassed = false;
    console.log(`  ${model}: ${runsPassed}/${runsTotal} runs passed${runsErrored ? ` (${runsErrored} failed on the request, not graded on content)` : ''}; ${casesPassed}/${results[model].length} cases passed every run`);
    const causes = tally(results[model].flatMap(item => item.failures ?? []));
    if (causes.length) console.log(`    ${dim('distinct failures by cause:')} ${causes.map(([label, count]) => `${label} ${count}`).join(', ')}`);
  }
  if (models.length > 1) console.log(`\n${comparisonLines(results).map(line => `  ${line}`).join('\n')}`);
  console.log(`\nResults saved to ${outRoot}/results.json`);
  if (record) {
    const recorded = results[models[0]].filter(item => item.passed > 0).length;
    const remaining = staleRecordings();
    console.log(`\n${bold('Recordings')}: written for ${recorded} case(s) in skills/*/tests/agent-transcripts/. Review with git status, then commit.`);
    console.log(remaining.length
      ? `${yellow(`${remaining.length} case(s) still have no current recording:`)}\n${remaining.map(item => `  ${item.skill}#${item.eval}`).join('\n')}`
      : green('Every case now has a current recording. Run make release-evidence to confirm.'));
  }
  console.log(dim('Transcripts hold model output and fixture content; review them before sharing.'));
  process.exit(stopped ? 3 : allPassed ? 0 : 1);
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url))) {
  main().catch(error => {
    console.error(`compare-eval-models: ${error.message}`);
    process.exit(2);
  });
}
