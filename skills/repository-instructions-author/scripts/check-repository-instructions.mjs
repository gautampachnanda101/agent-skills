#!/usr/bin/env node
/**
 * Checks a repository instruction file, whatever wrote it:
 *   - concise enough to keep in context
 *   - exact, non-vague test commands and verification guidance
 *   - an explicit sensitive-data policy without secret values
 *   - no direct contradictions around tests, lint, build, or generated files
 *   - no placeholder notes or secret-like credentials
 *
 * Usage: node check-repository-instructions.mjs [--json] <AGENTS.md>
 * Exits 1 on any problem, 2 on bad usage. Zero dependencies.
 */
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

export const LIMITS = Object.freeze({ lines: 120, tokens: 4000 });

const EXCLUDED_PLACEHOLDER_EXAMPLES = /`[^`\n]*(?:TODO|FIXME|TBD|XXX)[^`\n]*`/g;

function section(text, heading) {
  const lines = text.split('\n');
  const wanted = heading.toLowerCase();
  const start = lines.findIndex(line => /^##\s+/.test(line) && line.replace(/^##\s+/, '').trim().toLowerCase() === wanted);
  if (start === -1) return null;
  const end = lines.findIndex((line, index) => index > start && /^##\s+/.test(line));
  return lines.slice(start + 1, end === -1 ? lines.length : end).join('\n');
}

function shellCommands(text) {
  const commands = [];
  const lines = text.split('\n');
  let inShell = false;
  for (const line of lines) {
    const fence = /^(```|~~~)(.*)$/.exec(line.trim());
    if (fence) {
      if (inShell) inShell = false;
      else inShell = /^(?:sh|bash|shell)\s*$/i.test(fence[2].trim());
      continue;
    }
    if (!inShell) continue;
    const trimmed = line.trim().replace(/^[$>]\s*/, '');
    if (trimmed && !trimmed.startsWith('#')) commands.push(trimmed);
  }
  return commands;
}

export function estimatedTokens(text) {
  return Math.ceil(text.length / 4);
}

export function checkRepositoryInstructions(text) {
  const problems = [];
  const lines = text.replace(/\n$/, '').split('\n');
  if (lines.length > LIMITS.lines) problems.push({ rule: 'size', message: `${lines.length} lines exceeds the ${LIMITS.lines}-line limit` });
  const tokens = estimatedTokens(text);
  if (tokens > LIMITS.tokens) problems.push({ rule: 'size', message: `about ${tokens} tokens exceeds the ${LIMITS.tokens}-token limit` });

  const commandsSection = section(text, 'Commands');
  const verificationSection = section(text, 'Verification');
  if (commandsSection === null) problems.push({ rule: 'commands', message: 'missing Commands section' });
  if (verificationSection === null) problems.push({ rule: 'verification', message: 'missing Verification section' });

  const commands = commandsSection === null ? [] : shellCommands(commandsSection);
  const explicitlyHasNoTests = /\bno (?:automated )?test command exists\b|\bno install, test, lint, build, or CI command exists\b/i.test(commandsSection ?? '');
  if (commandsSection !== null && !commands.length && !explicitlyHasNoTests) problems.push({ rule: 'commands', message: 'Commands section has no copy-pasteable shell command' });

  const testCommand = /^(?:[A-Za-z0-9_.\/=-]+\s+)*(?:npm\s+(?:run\s+)?test[\w:.-]*|pnpm\s+(?:run\s+)?test[\w:.-]*|yarn\s+(?:run\s+)?test[\w:.-]*|bun\s+(?:run\s+)?test[\w:.-]*|node\s+--test(?:\s|$)|npx\s+(?:vitest|jest|mocha|ava)(?:\s|$)|(?:vitest|jest|mocha|ava)(?:\s|$)|pytest(?:\s|$)|tox(?:\s|$)|phpunit(?:\s|$)|rspec(?:\s|$)|cargo\s+test(?:\s|$)|go\s+test(?:\s|$)|dotnet\s+test(?:\s|$)|swift\s+test(?:\s|$)|mix\s+test(?:\s|$)|mvn(?:w)?(?:\s+\S+)*\s+test(?:\s|$)|gradle(?:w)?(?:\s+\S+)*\s+test(?:\s|$)|make\s+(?:test|check)(?:\s|$))/i;
  if (!explicitlyHasNoTests && !commands.some(command => testCommand.test(command))) problems.push({ rule: 'tests', message: 'missing an exact test command in the Commands section' });
  const vagueCommand = /^(?:run|execute|use|check|do)\s+(?:the\s+)?(?:tests?|test suite|lint|build|checks?)\b|^(?:npm|pnpm|yarn|bun)\s+run\s*$/i;
  for (const command of commands) {
    if (vagueCommand.test(command)) problems.push({ rule: 'vague-command', message: `vague command: ${command}` });
  }
  const vagueInstruction = /^(?:[-*]\s+)?(?:run|execute|use|check)\s+(?:the\s+)?(?:tests?|test suite|lint|build|checks?)\s*[.!]?\s*$/im.exec(commandsSection ?? '');
  if (vagueInstruction) problems.push({ rule: 'vague-command', message: `vague instruction: ${vagueInstruction[0].trim()}` });
  if (verificationSection !== null && !/(?:npm|pnpm|yarn|bun|node|pytest|tox|phpunit|rspec|cargo|go test|dotnet|swift test|mix test|mvn|gradle|make|vitest|jest|mocha|ava)\b|\`[^\`]+\`|\bno (?:automated )?test command\b/i.test(verificationSection)) {
    problems.push({ rule: 'verification', message: 'Verification section names no exact command or documented absence of one' });
  }
  const verificationRules = verificationSection === null ? [] : verificationSection.match(/\b(?:before handoff|run|verify|check|test|lint|build)\b/ig) ?? [];
  if (verificationSection !== null && !verificationRules.length) problems.push({ rule: 'verification', message: 'Verification section gives no action' });

  if (!/sensitive|secret|credential|personal data|customer (?:data|content)/i.test(text)) {
    problems.push({ rule: 'sensitive-data', message: 'missing a sensitive-data policy' });
  }
  const credential = /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----|\b(?:gh[pousr]_[A-Za-z0-9_]{16,}|github_pat_[A-Za-z0-9_]{16,}|AKIA[0-9A-Z]{16}|xox[baprs]-[A-Za-z0-9-]{10,}|sk-[A-Za-z0-9]{20,})\b|\b(?:password|api[_-]?key|client[_-]?secret|access[_-]?token)\s*[:=]\s*['"]?[A-Za-z0-9_+\/=-]{8,}/i.exec(text);
  if (credential) problems.push({ rule: 'secrets', message: `secret-like value found: ${credential[0].slice(0, 48)}` });

  const targets = [
    ['tests', /\b(?:never|do not|must not|don't|stop)\s+(?:run|execute|write|require|check)\b[^.\n]{0,40}\btests?\b/i, /(?:npm|pnpm|yarn|bun|node|pytest|tox|phpunit|rspec|cargo|go test|dotnet|swift test|mix test|mvn|gradle|make|vitest|jest|mocha|ava)[^\n]*test/i],
    ['lint', /\b(?:never|do not|must not|don't)\s+(?:run|execute|require)\b[^.\n]{0,40}\blint(?:ing)?\b/i, /(?:npm|pnpm|yarn|bun|make)[^\n]*lint/i],
    ['build', /\b(?:never|do not|must not|don't)\s+(?:run|execute|require)\b[^.\n]{0,40}\bbuild\b/i, /(?:npm|pnpm|yarn|bun|make)[^\n]*build/i],
    ['generated files', /\b(?:never|do not|must not|don't)\s+(?:edit|modify|change)\b[^.\n]{0,50}\bgenerated (?:files?|code)\b/i, /^(?![^\n]*(?:never|do not|must not|don't))[^\n]*\b(?:edit|modify|change)\s+generated (?:files?|code)\b/im]
  ];
  for (const [name, negative, positive] of targets) {
    if (negative.test(text) && positive.test(text)) problems.push({ rule: 'contradiction', message: `conflicting instructions about ${name}` });
  }

  const placeholder = /\b(TODO|FIXME|TBD|XXX)\b/.exec(text.replace(EXCLUDED_PLACEHOLDER_EXAMPLES, ''));
  if (placeholder) problems.push({ rule: 'placeholder', message: `"${placeholder[1]}" left in the instructions` });

  return problems;
}

function main() {
  const args = process.argv.slice(2);
  const json = args.includes('--json');
  const files = args.filter(arg => arg !== '--json');
  if (files.length !== 1) {
    console.error('Usage: node check-repository-instructions.mjs [--json] <AGENTS.md>');
    process.exit(2);
  }
  let text;
  try {
    text = fs.readFileSync(files[0], 'utf8');
  } catch (error) {
    console.error(`check-repository-instructions: cannot read ${files[0]}: ${error.code ?? error.message}`);
    process.exit(2);
  }
  const report = checkRepositoryInstructions(text);
  if (json) console.log(JSON.stringify({ problems: report }, null, 2));
  else {
    for (const problem of report) console.log(`${files[0]}: ${problem.rule}: ${problem.message}`);
    console.log(`Checked ${linesIn(text)} line(s): ${report.length} problem(s).`);
  }
  process.exit(report.length ? 1 : 0);
}

function linesIn(text) {
  return text.replace(/\n$/, '').split('\n').length;
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url))) main();
