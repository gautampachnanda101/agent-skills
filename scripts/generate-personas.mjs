#!/usr/bin/env node
import fs from 'node:fs';
import path from 'path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const source = path.join(root, 'docs/personas');
const target = path.join(root, '.github/agents');

export function renderPersona(persona) {
  const skills = persona.skills.map(skill => `- ${skill}`).join('\n');
  const discovery = persona.discovery ? `\n## Repository discovery\n\n${persona.discovery}\n` : '';
  const run = persona.allow.run.length ? persona.allow.run.map(rule => `- ${rule}`).join('\n') : '- run no commands';
  const write = persona.allow.write.map(rule => `- ${rule}`).join('\n');
  const outsideWrite = persona.outside_write ? `\n${persona.outside_write}\n` : '';
  const approval = persona.approval_message ?? `You may not approve a result. Stop for a person at: ${persona.approval}.`;
  return `---
name: ${persona.name}
description: ${persona.stance}
---

# ${persona.name} persona

${persona.stance}
${discovery}
## Skills

${skills}

## Allowed commands

${run}

## Allowed write paths

${write}
${outsideWrite}
## Approval

${approval}
`;
}

export function generatedFiles(rootDir = root) {
  const personaDir = path.join(rootDir, 'docs/personas');
  const agentDir = path.join(rootDir, '.github/agents');
  const files = fs.readdirSync(personaDir).filter(file => file.endsWith('.json') && file !== 'cases.json').sort();
  return Object.fromEntries(files.map(file => {
    const persona = JSON.parse(fs.readFileSync(path.join(personaDir, file), 'utf8'));
    return [`${persona.name}.agent.md`, renderPersona(persona)];
  }));
}

function main() {
  const write = process.argv.includes('--write');
  const files = generatedFiles();
  fs.mkdirSync(target, { recursive: true });
  let problems = [];
  for (const [file, text] of Object.entries(files)) {
    const destination = path.join(target, file);
    if (write) {
      fs.writeFileSync(destination, text);
    } else if (!fs.existsSync(destination) || fs.readFileSync(destination, 'utf8') !== text) {
      problems.push(`${path.relative(root, destination)} is out of date`);
    }
  }
  if (write) console.log(`Generated ${Object.keys(files).length} persona agent files.`);
  else {
    for (const problem of problems) console.log(`personas: ${problem}`);
    console.log(problems.length ? 'Persona agent files are out of date.' : 'Persona agent files are in sync.');
  }
  process.exit(problems.length ? 1 : 0);
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url))) main();
