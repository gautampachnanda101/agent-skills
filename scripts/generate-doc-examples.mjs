#!/usr/bin/env node

import fs from 'node:fs';
import path from 'path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const routingFile = path.join(root, 'tests', 'routing-prompts.json');
const docsDir = path.join(root, 'docs', 'skills');
const usageFile = path.join(root, 'docs', 'usage.md');
const repositoryUrl = 'https://github.com/gautampachnanda101/agent-skills/blob/main';
const write = process.argv.includes('--write');

function routing() {
  return JSON.parse(fs.readFileSync(routingFile, 'utf8'));
}

function evalSpec(skill) {
  const file = path.join(root, 'skills', skill, 'evals', 'evals.json');
  if (!fs.existsSync(file)) return null;
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

function recordings(skill) {
  const dir = path.join(root, 'skills', skill, 'tests', 'agent-transcripts');
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir)
    .filter(file => file.endsWith('.json'))
    .sort()
    .map(file => ({ file, transcript: JSON.parse(fs.readFileSync(path.join(dir, file), 'utf8')) }));
}

function githubLink(relativePath, label) {
  return `[${label}](${repositoryUrl}/${relativePath})`;
}

function evidenceFor(skill) {
  const spec = evalSpec(skill);
  const saved = recordings(skill);
  const items = [
    githubLink('tests/routing-prompts.json', 'routing prompt fixture'),
    'the routing regression check',
  ];
  if (spec) items.push(githubLink(`skills/${skill}/evals/evals.json`, 'behavior eval'));
  if (saved.length) {
    const label = saved[0].file.replace(/\.json$/, '');
    const rate = saved[0].transcript.pass_rate;
    const status = rate
      ? `recorded behavior: ${rate.passed}/${rate.runs} runs passed`
      : 'recorded behavior: pass rate unmeasured';
    items.push(githubLink(`skills/${skill}/tests/agent-transcripts/${saved[0].file}`, `${status}; transcript: ${label}`));
  }
  return items;
}

function concreteExample(skill, promptSet) {
  const prompt = promptSet.wins?.[0];
  if (!prompt) return null;
  const spec = evalSpec(skill);
  const first = spec?.evals?.[0];
  const expected = first?.expected_output
    ? first.expected_output
    : 'Follow the skill boundaries and report its result explicitly; no behavior recording is present for this skill yet.';
  const evidence = evidenceFor(skill);

  return `<!-- generated:concrete-examples:start -->

## Concrete example

**Verified by:** ${evidence.join(', ')}.

### Prompt

> ${prompt}

### Expected result

${expected}

<!-- generated:concrete-examples:end -->`;
}

function usageBlock(prompts) {
  const rows = Object.entries(prompts.skills).map(([skill, set]) => {
    const prompt = set.wins?.[0];
    if (!prompt) return null;
    const spec = evalSpec(skill);
    const saved = recordings(skill);
    const evidence = spec
      ? (saved.length ? 'routing + behavior eval + recording' : 'routing + behavior eval')
      : 'routing only';
    return `| [${skill}](skills/${skill}.md) | \`${prompt}\` | ${evidence} |`;
  }).filter(Boolean);

  return `<!-- generated:concrete-examples:start -->

## Concrete, evidence-linked examples

The public prompt patterns below come from the repository's routing fixture.
“Behavior eval” means a checked eval contract exists; “recording” means a
saved assistant/model transcript also exists. A routing-only row is not a
claim of behavior proof.

| Skill | Concrete prompt | Evidence |
| --- | --- | --- |
${rows.join('\n')}

<!-- generated:concrete-examples:end -->`;
}

function replaceGenerated(text, block) {
  const start = text.indexOf('<!-- generated:concrete-examples:start -->');
  const endMarker = '<!-- generated:concrete-examples:end -->';
  if (start !== -1) {
    const end = text.indexOf(endMarker, start);
    if (end === -1) throw new Error('concrete-examples end marker missing');
    const after = end + endMarker.length;
    return text.slice(0, start) + block + text.slice(after);
  }
  return `${text.trimEnd()}\n\n${block}\n`;
}

function main() {
  const prompts = routing();
  const problems = [];

  for (const [skill, set] of Object.entries(prompts.skills)) {
    const file = path.join(docsDir, `${skill}.md`);
    if (!fs.existsSync(file)) {
      problems.push(`missing docs page: docs/skills/${skill}.md`);
      continue;
    }
    const block = concreteExample(skill, set);
    if (!block) {
      problems.push(`${skill}: no routing prompt`);
      continue;
    }
    const text = fs.readFileSync(file, 'utf8');
    const expected = replaceGenerated(text, block);
    if (write) fs.writeFileSync(file, expected);
    else if (expected !== text) problems.push(`docs/skills/${skill}.md is out of date`);
  }

  const usage = fs.readFileSync(usageFile, 'utf8');
  const usageExpected = replaceGenerated(usage, usageBlock(prompts));
  if (write) fs.writeFileSync(usageFile, usageExpected);
  else if (usageExpected !== usage) problems.push('docs/usage.md is out of date');

  if (!write && problems.length) {
    console.error(problems.join('\n'));
    process.exit(1);
  }
  if (write) console.log('Concrete skill examples generated for the docs site.');
  else console.log('Concrete skill examples are in sync.');
}

main();
