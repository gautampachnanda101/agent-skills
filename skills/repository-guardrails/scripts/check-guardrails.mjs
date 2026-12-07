#!/usr/bin/env node
/**
 * Validates a generated repository-guardrails manifest and, when run from the
 * consumer repository, its installed JSON permission files.
 *
 * Usage:
 *   node check-guardrails.mjs <manifest> [--root <repository>]
 *   node check-guardrails.mjs --hook <copilot|cursor> --manifest <manifest>
 *
 * The hook mode reads one tool event as JSON from stdin and prints the host's
 * permission decision. It has no network access and performs no writes.
 * Zero dependencies, Node.js 20+.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ASSISTANTS = Object.freeze({
  copilot: {
    template: 'templates/copilot/hooks.json',
    target: '.github/hooks/repository-guardrails.json',
  },
  cursor: {
    template: 'templates/cursor/hooks.json',
    target: '.cursor/hooks.json',
  },
  kiro: {
    template: 'templates/kiro/agent.json',
    target: '.kiro/agents/repository-guardrails.json',
  },
  claude: {
    template: 'templates/claude/settings.json',
    target: '.claude/settings.json',
  },
  cline: {
    template: 'templates/cline/guardrails.json',
    target: '.cline/guardrails.json',
  },
  opencode: {
    template: 'templates/opencode/opencode.json',
    target: 'opencode.json',
  },
});

const REQUIRED_PRODUCTION = Object.freeze([
  'terraform',
  'tofu',
  'kubectl',
  'helm',
  'databaseMigrations',
  'deployments',
  'cloudWrites',
]);
const DEFERRED = new Set([
  'pull-request-template',
  'ci-guardrail-job',
  'pre-commit-guardrails',
  'ai-use-policy',
]);

function plainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function safeRelative(target) {
  return typeof target === 'string' && target.length > 0 &&
    !path.isAbsolute(target) &&
    !target.split(/[\\/]/).includes('..') &&
    !target.includes('\0');
}

function targetProblems(name, value) {
  const expected = ASSISTANTS[name];
  const problems = [];
  if (!expected) return [{ rule: 'assistant', message: `${name ?? '<missing>'} is not a supported assistant` }];
  if (value.template !== expected.template) problems.push({ rule: 'template', message: `${name} must use ${expected.template}` });
  if (value.target !== expected.target) problems.push({ rule: 'target', message: `${name} must target ${expected.target}` });
  if (!safeRelative(value.target)) problems.push({ rule: 'target', message: `${name} target must be a safe repository-relative path` });
  return problems;
}

export function checkManifest(manifest) {
  const problems = [];
  if (!plainObject(manifest)) return [{ rule: 'manifest', message: 'the manifest must be a JSON object' }];
  if (manifest.version !== 1) problems.push({ rule: 'version', message: 'version must be 1' });
  if (manifest.confirmation?.previewed !== true || manifest.confirmation?.approved !== true) {
    problems.push({ rule: 'confirmation', message: 'the complete preview must be shown and explicitly approved' });
  }
  if (!Array.isArray(manifest.assistants) || manifest.assistants.length === 0) {
    problems.push({ rule: 'assistants', message: 'assistants must be a non-empty array' });
  } else {
    const seen = new Set();
    for (const entry of manifest.assistants) {
      if (!plainObject(entry)) {
        problems.push({ rule: 'assistant', message: 'each assistant entry must be an object' });
        continue;
      }
      if (seen.has(entry.name)) problems.push({ rule: 'assistant', message: `${entry.name} is listed more than once` });
      seen.add(entry.name);
      problems.push(...targetProblems(entry.name, entry));
    }
  }
  const permissions = manifest.permissions;
  if (permissions?.edits !== 'ask') problems.push({ rule: 'edits', message: 'edits must be ask' });
  for (const family of REQUIRED_PRODUCTION) {
    if (permissions?.productionWrites?.[family] !== 'ask') {
      problems.push({ rule: 'production-writes', message: `${family} production writes must be ask` });
    }
  }
  if (permissions?.reviewSkills?.push !== 'deny') problems.push({ rule: 'review', message: 'push must be denied for review skills' });
  if (permissions?.reviewSkills?.merge !== 'deny') problems.push({ rule: 'review', message: 'merge must be denied for review skills' });
  if (manifest.remoteSettings !== 'manual-only') problems.push({ rule: 'remote', message: 'remoteSettings must be manual-only; never claim remote changes' });
  if (!Array.isArray(manifest.deferredTemplates)) {
    problems.push({ rule: 'deferred', message: 'deferredTemplates must list task 10 templates, not installed files' });
  } else {
    for (const value of manifest.deferredTemplates) {
      if (!DEFERRED.has(value)) problems.push({ rule: 'deferred', message: `${value} is not a recognised task 10 pointer` });
    }
  }
  return problems;
}

function readJson(file) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (error) {
    return { __readError: `cannot read ${file}: ${error.code ?? error.message}` };
  }
}

function textHasPolicy(value) {
  const text = JSON.stringify(value).toLowerCase();
  const required = ['terraform', 'tofu', 'kubectl', 'helm', 'migrate', 'deploy', 'cloudformation', 'git push', 'git merge', 'gh pr merge'];
  return required.filter(token => !text.includes(token));
}

export function checkInstalled(manifest, root) {
  const problems = [];
  const installed = Array.isArray(manifest?.assistants) ? manifest.assistants : [];
  for (const entry of installed) {
    if (!ASSISTANTS[entry.name] || !safeRelative(entry.target)) continue;
    const file = path.resolve(root, entry.target);
    if (file !== path.join(path.resolve(root), entry.target)) continue;
    if (!fs.existsSync(file)) {
      problems.push({ rule: 'installed', message: `${entry.target} is missing` });
      continue;
    }
    const value = readJson(file);
    if (value.__readError) {
      problems.push({ rule: 'installed', message: `${entry.name}: ${value.__readError}` });
      continue;
    }
    if (entry.name === 'copilot' || entry.name === 'cursor') {
      const text = JSON.stringify(value);
      if (!text.includes('check-guardrails.mjs') || (!text.includes('preToolUse') && !text.includes('beforeShellExecution'))) {
        problems.push({ rule: 'installed', message: `${entry.target} does not contain the guardrail hook` });
      }
      continue;
    }
    if (entry.name === 'claude' && (!Array.isArray(value.permissions?.ask) || !Array.isArray(value.permissions?.deny))) {
      problems.push({ rule: 'installed', message: `${entry.target} must contain permissions.ask and permissions.deny arrays` });
      continue;
    }
    if (entry.name === 'kiro' && !Array.isArray(value.permissions?.rules)) {
      problems.push({ rule: 'installed', message: `${entry.target} must contain permissions.rules` });
      continue;
    }
    if (entry.name === 'cline' && !value.toolPolicies?.editor && !Array.isArray(value.commandPermissions?.ask)) {
      problems.push({ rule: 'installed', message: `${entry.target} must contain Cline tool and command policies` });
      continue;
    }
    if (entry.name === 'opencode' && !Array.isArray(value.permissions) && !plainObject(value.permission)) {
      problems.push({ rule: 'installed', message: `${entry.target} must contain permissions` });
      continue;
    }
    const missing = textHasPolicy(value);
    if (missing.length) problems.push({ rule: 'installed', message: `${entry.target} is missing policy tokens: ${missing.join(', ')}` });
  }
  return problems;
}

const DENY_COMMAND = /(?:^|[;&|()\s])(git\s+push|git\s+merge|gh\s+pr\s+merge)(?:\s|$)/i;
const PRODUCTION_COMMAND = /(?:^|[;&|()\s])(?:terraform\s+(?:apply|destroy|import|state)|tofu\s+(?:apply|destroy|import|state)|kubectl\s+(?:apply|create|delete|patch|replace|edit|scale|rollout|set|drain|cordon|taint|label|annotate)|helm\s+(?:install|upgrade|uninstall|rollback|delete)|(?:alembic\s+upgrade|prisma\s+migrate\s+deploy|knex\s+migrate:latest|sequelize\s+db:migrate|flyway\s+migrate|liquibase\s+update|goose\s+up|rails\s+db:migrate|manage\.py\s+migrate)|(?:azd\s+(?:up|deploy)|serverless\s+deploy|vercel(?:\s+--prod)?\s*$|netlify\s+deploy|gh\s+workflow\s+run|aws\s+cloudformation\s+deploy)|(?:az|aws|gcloud)\s+.*(?:create|update|delete|deploy|set|tag|attach|detach))(?:\s|$)/i;

function commandFrom(event) {
  const input = event.tool_input ?? event.toolInput ?? event.input ?? event;
  return [event.command, input.command, input.cmd, input.script].find(value => typeof value === 'string') ?? '';
}

function editEvent(event) {
  const name = String(event.tool_name ?? event.toolName ?? event.name ?? event.hook_event_name ?? event.hookEventName ?? '').toLowerCase();
  return /edit|write|patch|fileedit|notebook/.test(name) || Object.hasOwn(event, 'file_path') || Object.hasOwn(event, 'edits');
}

export function decide(event) {
  const command = commandFrom(event);
  if (DENY_COMMAND.test(command)) return { decision: 'deny', reason: `Review guardrail blocks: ${command.split(/\s+/).slice(0, 3).join(' ')}` };
  if (editEvent(event) || PRODUCTION_COMMAND.test(command)) return { decision: 'ask', reason: 'Repository guardrail requires approval for edits and production writes' };
  return { decision: 'allow', reason: 'No guarded local or production write matched' };
}

function hookReply(host, result) {
  if (host === 'copilot') return {
    hookSpecificOutput: {
      hookEventName: 'PreToolUse',
      permissionDecision: result.decision,
      permissionDecisionReason: result.reason,
    },
  };
  return { permission: result.decision, message: result.reason };
}

function usage(message) {
  if (message) console.error(`check-guardrails: ${message}`);
  console.error('Usage: node check-guardrails.mjs <manifest> [--root <repository>]');
  console.error('   or: node check-guardrails.mjs --hook <copilot|cursor> --manifest <manifest>');
  process.exit(2);
}

function main() {
  const args = process.argv.slice(2);
  const option = name => {
    const index = args.indexOf(name);
    return index === -1 ? undefined : args[index + 1];
  };
  const host = option('--hook');
  const manifestFile = option('--manifest') ?? args.find(arg => !arg.startsWith('--') && arg !== host && arg !== option('--root'));
  if (!manifestFile) usage('a manifest is required');
  const manifest = readJson(manifestFile);
  if (manifest.__readError) usage(manifest.__readError);
  const problems = checkManifest(manifest);
  if (host) {
    if (!['copilot', 'cursor'].includes(host)) usage('hook host must be copilot or cursor');
    if (problems.length) {
      const result = { decision: 'ask', reason: `Guardrail manifest invalid: ${problems[0].message}` };
      console.log(JSON.stringify(hookReply(host, result)));
      process.exit(0);
    }
    let event;
    try { event = JSON.parse(fs.readFileSync(0, 'utf8') || '{}'); }
    catch { console.log(JSON.stringify(hookReply(host, { decision: 'ask', reason: 'Guardrail could not parse the tool event' }))); process.exit(0); }
    console.log(JSON.stringify(hookReply(host, decide(event))));
    process.exit(0);
  }
  const root = option('--root') ?? process.cwd();
  problems.push(...checkInstalled(manifest, root));
  for (const problem of problems) console.log(`${problem.rule}: ${problem.message}`);
  console.log(`Checked ${manifestFile}: ${problems.length} problem(s).`);
  process.exit(problems.length ? 1 : 0);
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url))) main();
