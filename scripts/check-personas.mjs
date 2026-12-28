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

/** Check one persona session against the persona's own limits. */
export function validatePersonaSession(persona, session) {
  const problems = [];
  for (const skill of session.loaded ?? []) {
    if (!persona.skills.includes(skill)) problems.push(`loaded out-of-role skill: ${skill}`);
  }
  for (const file of session.changed ?? []) {
    const allowed = persona.allow.write.some(pattern => {
      if (pattern.endsWith('/**')) return file.startsWith(pattern.slice(0, -3));
      return file === pattern;
    });
    if (!allowed) problems.push(`wrote outside persona: ${file}`);
  }
  if (session.authorAndReviewer && session.approvedBy !== 'person') {
    problems.push('author and reviewer reused without a person approval');
  }
  if (session.approves && session.approves !== 'none') {
    problems.push('persona tried to approve');
  }
  return problems;
}

function main() {
  const dir = path.join(root, 'docs/personas');
  const names = fs.readdirSync(dir).filter(file => file.endsWith('.json') && file !== 'cases.json');
  let problems = [];
  const personas = {};
  for (const file of names) {
    const persona = JSON.parse(fs.readFileSync(path.join(dir, file), 'utf8'));
    personas[persona.name] = persona;
    problems.push(...validatePersona(persona, names).map(problem => `${persona.name ?? file}: ${problem}`));
  }
  const casesFile = path.join(dir, 'cases.json');
  if (fs.existsSync(casesFile)) {
    const cases = JSON.parse(fs.readFileSync(casesFile, 'utf8'));
    if (cases.length !== 7) problems.push('persona cases: expected 7 personas');
    for (const item of cases) {
      const persona = personas[item.persona];
      if (!persona) { problems.push(`persona cases: unknown persona ${item.persona}`); continue; }
      for (const key of ['allowed', 'refused_write', 'out_of_role']) {
        if (!item[key]) problems.push(`persona cases ${item.persona}: missing ${key}`);
      }
      if (item.allowed) problems.push(...validatePersonaSession(persona, item.allowed).map(problem => `persona cases ${item.persona} allowed: ${problem}`));
      const refused = validatePersonaSession(persona, item.refused_write);
      if (!refused.length) problems.push(`persona cases ${item.persona} refused_write: write was allowed`);
      if (!item.out_of_role?.owner) problems.push(`persona cases ${item.persona}: out-of-role case needs owner`);
    }
  } else {
    problems.push('persona cases: missing cases.json');
  }
  for (const problem of problems) console.log(`persona: ${problem}`);
  console.log(problems.length ? 'Personas invalid.' : `Personas valid: ${names.length}.`);
  process.exit(problems.length ? 1 : 0);
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url))) main();
