#!/usr/bin/env node

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
if (args.includes('--help') || args.includes('-h')) {
  console.log('Usage: agent-skills-check [--repository] [skill-directory|repository-directory]');
  console.log('Validates Agent Skills metadata and layout. --repository adds repository publication rules.');
  process.exit(0);
}
const repositoryMode = args.includes('--repository');
const targetArgument = args.find(argument => !argument.startsWith('--'));
const target = targetArgument ? path.resolve(targetArgument) : root;
const directSkill = fs.existsSync(path.join(target, 'SKILL.md'));
const discoveredSkills = directSkill ? null : (fs.existsSync(path.join(target, 'skills')) ? path.join(target, 'skills') : null);
const skillsDir = discoveredSkills ?? (directSkill ? target : target);
const problems = [];

const NAME_LIMIT = 64;
const DESCRIPTION_LIMIT = 1024;
const COMPATIBILITY_LIMIT = 500;
const LINE_LIMIT = 500;
const TOKEN_LIMIT = 5000;
const ALLOWED_FIELDS = new Set(['name', 'description', 'license', 'compatibility', 'metadata', 'allowed-tools']);

function scalar(value) {
  const text = value.trim();
  if (text.length < 2) return text;
  const quote = text[0];
  if ((quote === '"' || quote === "'") && text.endsWith(quote)) {
    return text.slice(1, -1);
  }
  return text;
}

function frontmatter(text) {
  const match = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(text);
  if (!match) return null;

  const values = {};
  let current = null;
  for (const line of match[1].split(/\r?\n/)) {
    const top = /^([A-Za-z][A-Za-z0-9_-]*):\s*(.*)$/.exec(line);
    if (top) {
      const [, key, raw] = top;
      current = key;
      values[key] = raw.trim() === '' ? {} : scalar(raw);
      continue;
    }
    const nested = /^ {2}([A-Za-z][A-Za-z0-9_-]*):\s*(.*)$/.exec(line);
    if (nested && current && typeof values[current] === 'object') {
      values[current][nested[1]] = scalar(nested[2]);
    }
  }
  return values;
}

function check() {
  const directories = directSkill
    ? [{ name: path.basename(target), directory: target }]
    : fs.readdirSync(skillsDir, { withFileTypes: true })
      .filter(entry => entry.isDirectory())
      .map(entry => ({ name: entry.name, directory: path.join(skillsDir, entry.name) }))
      .sort((a, b) => a.name.localeCompare(b.name));

  for (const { name: directory, directory: skillDirectory } of directories) {
    const file = path.join(skillDirectory, 'SKILL.md');
    if (!fs.existsSync(file) || !fs.statSync(file).isFile()) continue;

    const text = fs.readFileSync(file, 'utf8');
    const metadata = frontmatter(text);
    const label = `${directory}/SKILL.md`;
    if (!metadata) {
      problems.push(`${label}: missing YAML frontmatter`);
      continue;
    }

    for (const field of Object.keys(metadata)) {
      if (!ALLOWED_FIELDS.has(field)) problems.push(`${label}: unexpected frontmatter field ${field}`);
    }

    if (!metadata.name) problems.push(`${label}: name is required`);
    if (metadata.name) {
      const normalizedName = metadata.name.normalize('NFKC');
      if (normalizedName.length > NAME_LIMIT) problems.push(`${label}: name exceeds ${NAME_LIMIT} characters`);
      if (normalizedName !== normalizedName.toLowerCase()) problems.push(`${label}: name must be lowercase`);
      if (normalizedName.startsWith('-') || normalizedName.endsWith('-')) {
        problems.push(`${label}: name must not start or end with a hyphen`);
      }
      if (normalizedName.includes('--')) problems.push(`${label}: name must not contain consecutive hyphens`);
      if (!/^[\p{L}\p{N}-]+$/u.test(normalizedName)) {
        problems.push(`${label}: name must contain only letters, digits, and hyphens`);
      }
      if (normalizedName !== directory) problems.push(`${label}: name must match directory ${directory}`);
    }

    if (!metadata.description) problems.push(`${label}: description is required`);
    if (metadata.description && metadata.description.length > DESCRIPTION_LIMIT) {
      problems.push(`${label}: description exceeds ${DESCRIPTION_LIMIT} characters`);
    }
    if (metadata.license !== undefined) {
      if (typeof metadata.license !== 'string' || metadata.license.length === 0) {
        problems.push(`${label}: license must be a non-empty string`);
      }
    }
    if (metadata.compatibility !== undefined) {
      if (typeof metadata.compatibility !== 'string' || metadata.compatibility.length === 0) {
        problems.push(`${label}: compatibility must be a non-empty string`);
      } else if (metadata.compatibility.length > COMPATIBILITY_LIMIT) {
        problems.push(`${label}: compatibility exceeds ${COMPATIBILITY_LIMIT} characters`);
      }
    }
    if (repositoryMode) {
      if (!metadata.license) problems.push(`${label}: repository publication requires a license`);
      if (!metadata.metadata?.author) problems.push(`${label}: repository publication requires metadata.author`);
      if (!metadata.metadata?.version || !/^\d+\.\d+\.\d+$/.test(metadata.metadata.version)) {
        problems.push(`${label}: repository publication requires metadata.version semantic versioning`);
      }
    }

    const lines = text.split(/\r?\n/).length;
    const estimatedTokens = Math.ceil(text.length / 4);
    if (lines > LINE_LIMIT) problems.push(`${label}: exceeds ${LINE_LIMIT} lines`);
    if (estimatedTokens > TOKEN_LIMIT) problems.push(`${label}: exceeds ${TOKEN_LIMIT} estimated tokens`);

    const linked = new Set([...text.matchAll(/\]\(\.\/([^)#\s]+)/g)].map(match => match[1]));
    for (const target of linked) {
      if (!fs.existsSync(path.join(skillDirectory, target))) {
        problems.push(`${label}: links to missing resource ${target}`);
      }
    }

    for (const entry of fs.readdirSync(skillDirectory, { withFileTypes: true })) {
      if (entry.isFile() && entry.name.endsWith('.md') && entry.name !== 'SKILL.md') {
        if (!linked.has(entry.name)) {
          problems.push(`${label}: guide ${entry.name} is never linked from SKILL.md`);
        }
      }
    }
  }
}

check();

if (problems.length) {
  console.error('Agent Skills validation failed:');
  for (const problem of problems) console.error(`- ${problem}`);
  process.exit(1);
}

console.log('Agent Skills validation passed.');
