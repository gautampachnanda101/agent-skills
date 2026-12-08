#!/usr/bin/env node
/**
 * Generates and checks the plugin files for assistants other than Claude Code,
 * all from .claude-plugin/plugin.json, so name, version, and description
 * cannot drift apart.
 *
 *   plugin.json            the Agent Plugins 1.0.0 manifest (an open standard)
 *   gemini-extension.json  the Gemini CLI extension manifest
 *
 *   node scripts/plugin-manifests.mjs           check; exit 1 and name the fix if anything is wrong
 *   node scripts/plugin-manifests.mjs --write   regenerate both files
 *
 * The rules come from each format's own documentation: the Agent Plugins
 * 1.0.0 specification (manifest, name, and skills layout) and Gemini CLI's
 * extension reference. Codex's own manifest loader accepts a root plugin.json
 * that declares the standard's $schema.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const AGENT_PLUGIN_SCHEMA = 'https://agent-plugins.org/schemas/1.0.0/plugin.schema.json';
const ALLOWED = new Set(['$schema', 'name', 'version', 'description', 'author', 'homepage', 'repository', 'license', 'keywords', 'extensions']);
const STRING_FIELDS = ['version', 'description', 'homepage', 'repository', 'license'];

/** Both manifests, as { file: object }, from the Claude plugin manifest. */
export function manifestsFrom(claude) {
  const agent = { $schema: AGENT_PLUGIN_SCHEMA, name: claude.name };
  for (const field of ['version', 'description']) if (claude[field] !== undefined) agent[field] = claude[field];
  if (claude.author) agent.author = Object.fromEntries(['name', 'email', 'url'].filter(key => claude.author[key]).map(key => [key, claude.author[key]]));
  for (const field of ['homepage', 'repository', 'license', 'keywords']) if (claude[field] !== undefined) agent[field] = claude[field];
  return {
    'plugin.json': agent,
    'gemini-extension.json': { name: claude.name, version: claude.version, description: claude.description },
  };
}

/** Problems with an Agent Plugins 1.0.0 manifest; an empty list means it conforms. */
export function validateAgentPlugin(manifest) {
  const problems = [];
  if (!manifest || typeof manifest !== 'object' || Array.isArray(manifest)) return ['the manifest must be a JSON object'];
  for (const key of Object.keys(manifest)) if (!ALLOWED.has(key)) problems.push(`unknown top-level field "${key}"; the schema is closed`);
  if (manifest.$schema !== AGENT_PLUGIN_SCHEMA) problems.push(`$schema must be ${AGENT_PLUGIN_SCHEMA}`);
  const name = manifest.name;
  if (typeof name !== 'string' || !name) problems.push('name is required');
  else if (name.length > 64 || !/^[a-z0-9]([a-z0-9.-]*[a-z0-9])?$/.test(name) || /--|\.\./.test(name)) {
    problems.push('name must be 1 to 64 characters of a-z, 0-9, "-" and ".", start and end alphanumeric, with no "--" or ".."');
  }
  for (const field of STRING_FIELDS) if (manifest[field] !== undefined && typeof manifest[field] !== 'string') problems.push(`${field} must be a string`);
  if (manifest.keywords !== undefined && !(Array.isArray(manifest.keywords) && manifest.keywords.every(item => typeof item === 'string'))) problems.push('keywords must be an array of strings');
  if (manifest.author !== undefined) {
    const author = manifest.author;
    if (!author || typeof author !== 'object' || Array.isArray(author)) problems.push('author must be an object');
    else for (const [key, value] of Object.entries(author)) {
      if (!['name', 'email', 'url'].includes(key)) problems.push(`author.${key} is not allowed`);
      else if (typeof value !== 'string') problems.push(`author.${key} must be a string`);
    }
  }
  if (manifest.extensions !== undefined && (typeof manifest.extensions !== 'object' || manifest.extensions === null || Array.isArray(manifest.extensions))) problems.push('extensions must be an object');
  return problems;
}

/** Problems with a Gemini CLI extension manifest, for the fields this repository writes. */
export function validateGeminiExtension(manifest) {
  const problems = [];
  if (!manifest || typeof manifest !== 'object' || Array.isArray(manifest)) return ['the manifest must be a JSON object'];
  if (typeof manifest.name !== 'string' || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(manifest.name)) problems.push('name must be lowercase letters or numbers with dashes between them');
  for (const field of ['version', 'description']) if (typeof manifest[field] !== 'string' || !manifest[field]) problems.push(`${field} is required`);
  return problems;
}

/** Problems with the skills/ folder, by the Agent Plugins layout rules. */
export function validateSkillsLayout(rootDir = root) {
  const problems = [];
  const skills = path.join(rootDir, 'skills');
  if (!fs.existsSync(skills) || !fs.statSync(skills).isDirectory()) return ['skills/ must be a directory'];
  const base = fs.realpathSync(rootDir);
  const inside = target => {
    const real = fs.realpathSync(target);
    return real === base || real.startsWith(base + path.sep);
  };
  const walk = dir => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isSymbolicLink() && !inside(full)) problems.push(`${path.relative(rootDir, full)} is a symbolic link that leaves the plugin`);
      else if (entry.isDirectory()) walk(full);
    }
  };
  walk(skills);
  for (const entry of fs.readdirSync(skills, { withFileTypes: true }).filter(item => item.isDirectory())) {
    const file = path.join(skills, entry.name, 'SKILL.md');
    if (!fs.existsSync(file) || !fs.lstatSync(file).isFile()) problems.push(`skills/${entry.name} has no regular SKILL.md file`);
  }
  return problems;
}

function render(object) {
  return JSON.stringify(object, null, 2) + '\n';
}

/** Everything wrong with the committed files, as lines a person can act on. */
export function checkRepository(rootDir = root) {
  const problems = [];
  const claude = JSON.parse(fs.readFileSync(path.join(rootDir, '.claude-plugin', 'plugin.json'), 'utf8'));
  const expected = manifestsFrom(claude);
  for (const [file, object] of Object.entries(expected)) {
    const target = path.join(rootDir, file);
    if (!fs.existsSync(target)) {
      problems.push(`${file} is missing`);
      continue;
    }
    const text = fs.readFileSync(target, 'utf8');
    if (text !== render(object)) problems.push(`${file} differs from what .claude-plugin/plugin.json generates`);
    let parsed;
    try {
      parsed = JSON.parse(text);
    } catch {
      problems.push(`${file} is not valid JSON`);
      continue;
    }
    const faults = file === 'plugin.json' ? validateAgentPlugin(parsed) : validateGeminiExtension(parsed);
    for (const fault of faults) problems.push(`${file}: ${fault}`);
  }
  for (const fault of validateSkillsLayout(rootDir)) problems.push(fault);
  return problems;
}

function main() {
  if (process.argv.slice(2).some(arg => arg !== '--write')) {
    console.error('Usage: node scripts/plugin-manifests.mjs [--write]');
    process.exit(2);
  }
  if (process.argv.includes('--write')) {
    const claude = JSON.parse(fs.readFileSync(path.join(root, '.claude-plugin', 'plugin.json'), 'utf8'));
    for (const [file, object] of Object.entries(manifestsFrom(claude))) fs.writeFileSync(path.join(root, file), render(object));
    console.log('wrote plugin.json and gemini-extension.json from .claude-plugin/plugin.json');
    return;
  }
  const problems = checkRepository();
  if (problems.length) {
    for (const problem of problems) console.error(`plugin-manifests: ${problem}`);
    console.error('Run node scripts/plugin-manifests.mjs --write');
    process.exit(1);
  }
  console.log('plugin-manifests: plugin.json and gemini-extension.json match .claude-plugin/plugin.json, and skills/ follows the layout');
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url))) main();
