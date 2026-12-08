#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export function validatePersona(persona, names = []) {
  const problems = [];
  if (!persona?.name) problems.push('missing name');
  if (!persona?.role_page || !fs.existsSync(path.join(root, persona.role_page))) problems.push('missing or unknown role page');
  if (!Array.isArray(persona?.skills) || !persona.skills.length) problems.push('missing skills');
  for (const skill of persona.skills ?? []) if (!fs.existsSync(path.join(root, 'skills', skill, 'SKILL.md'))) problems.push(`missing skill: ${skill}`);
  if (!persona?.allow || !Array.isArray(persona.allow.run) || !Array.isArray(persona.allow.write)) problems.push('missing allow.run or allow.write');
  if (/approve|approval/i.test(persona?.stance ?? '')) problems.push('persona may not approve');
  if (names.includes(persona?.name) && names.indexOf(persona.name) !== names.lastIndexOf(persona.name)) problems.push('duplicate persona');
  return problems;
}

export function validateAuthorReviewer(persona) {
  return persona.allow.write.some(pattern => /^src|^test|^tests/.test(pattern)) &&
    persona.skills.some(skill => /review/.test(skill));
}

function main() {
  const dir = path.join(root, 'docs/personas');
  const names = fs.readdirSync(dir).filter(file => file.endsWith('.json'));
  let problems = [];
  for (const file of names) {
    const persona = JSON.parse(fs.readFileSync(path.join(dir, file), 'utf8'));
    problems.push(...validatePersona(persona, names).map(problem => `${persona.name ?? file}: ${problem}`));
  }
  for (const problem of problems) console.log(`persona: ${problem}`);
  console.log(problems.length ? 'Personas invalid.' : `Personas valid: ${names.length}.`);
  process.exit(problems.length ? 1 : 0);
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url))) main();
