#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export function validateWorkflow(workflow, personasDir = path.join(root, 'docs/personas'), skillsDir = path.join(root, 'skills')) {
  const problems = [];
  const stages = workflow?.stages;
  if (!Array.isArray(stages) || !stages.length) return ['workflow has no stages'];
  const ids = new Set();
  for (const stage of stages) {
    if (!stage.id) problems.push('stage missing id');
    if (ids.has(stage.id)) problems.push(`duplicate stage id: ${stage.id}`);
    ids.add(stage.id);
    if (!stage.persona) problems.push(`${stage.id}: missing persona`);
    else if (!fs.existsSync(path.join(personasDir, `${stage.persona}.json`))) problems.push(`${stage.id}: unknown persona ${stage.persona}`);
    if (!stage.skill) problems.push(`${stage.id}: missing skill`);
    else if (!fs.existsSync(path.join(skillsDir, stage.skill, 'SKILL.md'))) problems.push(`${stage.id}: unknown skill ${stage.skill}`);
    if ((!stage.check || stage.check.trim() === '') && (!stage.gate || stage.gate.trim() === '')) problems.push(`${stage.id}: neither check nor gate`);
  }
  for (let i = 0; i < stages.length; i++) {
    const stage = stages[i];
    if (!stage.check && !stage.gate) continue;
    if (i === stages.length - 1) continue;
    for (const output of stage.writes ?? []) {
      if (!stages.slice(i + 1).some(later => (later.reads ?? []).some(input => input === output || (output.endsWith('/**') && input.startsWith(output.slice(0, -2)))))) {
        if (output !== 'src/**' && output !== 'tests/**') problems.push(`${stage.id}: output ${output} is read by no later stage`);
      }
    }
  }
  const specStages = stages.filter(stage => /author|implement|change/.test(stage.skill));
  for (const author of specStages) {
    if (!stages.some(stage => stage.id !== author.id && /review/.test(stage.skill) && stage.persona !== author.persona)) {
      problems.push(`${author.id}: no later independent reviewer`);
    }
  }
  return problems;
}

function main() {
  const dir = path.join(root, 'docs/workflows');
  let problems = [];
  for (const file of fs.readdirSync(dir).filter(file => file.endsWith('.json'))) {
    const workflow = JSON.parse(fs.readFileSync(path.join(dir, file), 'utf8'));
    problems.push(...validateWorkflow(workflow).map(problem => `${workflow.name}: ${problem}`));
  }
  for (const problem of problems) console.log(`workflow: ${problem}`);
  console.log(problems.length ? 'Workflows invalid.' : 'Workflows valid.');
  process.exit(problems.length ? 1 : 0);
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url))) main();
