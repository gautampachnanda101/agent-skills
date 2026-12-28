#!/usr/bin/env node
/**
 * Checks Terraform and Kubernetes files for the patterns that most often
 * expose data, lose it, or grant too much. It reads the files line by line,
 * so it needs no dependencies and no cloud credentials; it does not judge
 * whether the change does the right job.
 *
 * Terraform (.tf):
 *   public-access    a public ACL, a public-access block turned off, a policy
 *                    allowing every principal (a Deny for every principal is
 *                    fine), or `publicly_accessible = true`
 *   open-ingress     an ingress rule open to 0.0.0.0/0 or ::/0 on any port
 *                    other than 80 or 443
 *   wildcard-iam     an IAM policy allowing every action ("*")
 *   unencrypted      `encrypted = false` or `storage_encrypted = false`
 *   deletion         deletion protection off, `prevent_destroy = false`,
 *                    `skip_final_snapshot = true`, or `force_destroy = true`
 *   secret           a literal password, secret, token, or key
 *   unpinned-module  a git module source with no `?ref=`
 * Kubernetes (.yaml, .yml):
 *   privileged       `privileged: true` or `allowPrivilegeEscalation: true`
 *   root             `runAsUser: 0` or `runAsNonRoot: false`
 *   host             `hostNetwork`, `hostPID`, or `hostIPC` true, or a
 *                    `hostPath` volume
 *   image-tag        an image with no tag, or the `latest` tag
 *   limits           containers with no resource limits
 *
 * Markdown (.md): the fenced blocks tagged hcl, terraform, or tf are checked
 * as Terraform, and those tagged yaml or yml as Kubernetes, with line numbers
 * in the Markdown file.
 *
 * Usage: node check-iac.mjs [--json] <file...>
 * Exits 1 on any problem, 2 on bad usage. Zero dependencies.
 */
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const OPEN = /"(0\.0\.0\.0\/0|::\/0)"/;
const WEB_PORTS = new Set(['80', '443']);

// The text of each `<name> {` block, with its first line, by brace counting.
function blocks(lines, name) {
  const found = [];
  lines.forEach((line, index) => {
    if (!new RegExp(`^\\s*${name}\\s*\\{`).test(line)) return;
    let depth = 0;
    const body = [];
    for (let i = index; i < lines.length; i++) {
      body.push(lines[i]);
      depth += (lines[i].match(/\{/g) ?? []).length - (lines[i].match(/\}/g) ?? []).length;
      if (depth <= 0) break;
    }
    found.push({ line: index + 1, text: body.join('\n') });
  });
  return found;
}

// A line without its comment; `#` or `//` inside a string is kept.
function code(line) {
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    if (line[i] === '"' && line[i - 1] !== '\\') quoted = !quoted;
    if (!quoted && (line[i] === '#' || (line[i] === '/' && line[i + 1] === '/'))) return line.slice(0, i);
  }
  return line;
}

// Whether the policy statement around a line denies rather than allows: a
// Deny for every principal, such as refusing requests without TLS, grants
// nothing. The nearest effect within the statement's usual size decides.
function denies(lines, index) {
  let nearest;
  for (let distance = 0; distance <= 12 && nearest === undefined; distance++) {
    for (const i of [index - distance, index + distance]) {
      const effect = /\b"?[Ee]ffect"?\s*[:=]\s*"(\w+)"/.exec(code(lines[i] ?? ''));
      if (effect) { nearest = effect[1]; break; }
    }
  }
  return nearest === 'Deny';
}

export function checkTerraform(text) {
  const problems = [];
  const lines = text.split('\n');
  const add = (line, rule, message) => problems.push({ line, rule, message });
  lines.forEach((raw, index) => {
    const line = code(raw);
    const n = index + 1;
    if (/\bacl\s*=\s*"public-read(-write)?"/.test(line)) add(n, 'public-access', 'a public ACL lets anyone read the bucket');
    if (/\b(block_public_acls|block_public_policy|ignore_public_acls|restrict_public_buckets)\s*=\s*false\b/.test(line)) add(n, 'public-access', `\`${/(\w+)\s*=/.exec(line)[1]} = false\` turns off a public-access block`);
    if (/("Principal"\s*:\s*"\*"|\bPrincipal\s*=\s*"\*"|\bidentifiers\s*=\s*\[\s*"\*"\s*\])/.test(line) && !denies(lines, index)) add(n, 'public-access', 'a policy grants access to everyone (`*` principal)');
    if (/\bpublicly_accessible\s*=\s*true\b/.test(line)) add(n, 'public-access', '`publicly_accessible = true` gives the database a public address');
    if (/\b(storage_)?encrypted\s*=\s*false\b/.test(line)) add(n, 'unencrypted', 'storage is not encrypted at rest');
    if (/\bdeletion_protection\s*=\s*false\b/.test(line)) add(n, 'deletion', 'deletion protection is off, so one apply can delete the resource');
    if (/\bprevent_destroy\s*=\s*false\b/.test(line)) add(n, 'deletion', '`prevent_destroy = false` lets a plan destroy the resource');
    if (/\bskip_final_snapshot\s*=\s*true\b/.test(line)) add(n, 'deletion', '`skip_final_snapshot = true` deletes the data with no final snapshot');
    if (/\bforce_destroy\s*=\s*true\b/.test(line)) add(n, 'deletion', '`force_destroy = true` deletes the bucket with everything in it');
    const secret = /\b(password|secret|token|api_key|access_key|secret_key)\s*=\s*"([^"]*)"/i.exec(line);
    if (secret && secret[2].length >= 6 && !/\$\{|^var\.|^data\./.test(secret[2])) add(n, 'secret', `a literal \`${secret[1]}\` is committed in the file`);
    const source = /\bsource\s*=\s*"(git::[^"]+|git@[^"]+|github\.com\/[^"]+)"/.exec(line);
    if (source && !/[?&]ref=/.test(source[1])) add(n, 'unpinned-module', 'a git module source with no `?ref=` runs whatever the branch holds');
    if (/("Action"\s*:\s*"\*"|\bactions\s*=\s*\[\s*"\*"\s*\]|\bAction\s*=\s*"\*")/.test(line)) add(n, 'wildcard-iam', 'the policy allows every action');
  });
  const ingress = [...blocks(lines, 'ingress'), ...blocks(lines, 'resource\\s+"aws_security_group_rule"\\s+"[^"]+"').filter(b => /type\s*=\s*"ingress"/.test(b.text))];
  for (const block of ingress) {
    if (!OPEN.test(block.text)) continue;
    const from = /from_port\s*=\s*(\d+)/.exec(block.text)?.[1];
    const to = /to_port\s*=\s*(\d+)/.exec(block.text)?.[1];
    if (from && from === to && WEB_PORTS.has(from)) continue;
    add(block.line, 'open-ingress', `ingress from the whole internet on ${from === to ? `port ${from}` : `ports ${from ?? '?'}-${to ?? '?'}`}`);
  }
  return problems.sort((a, b) => a.line - b.line);
}

export function checkKubernetes(text) {
  const problems = [];
  const lines = text.split('\n');
  const add = (line, rule, message) => problems.push({ line, rule, message });
  lines.forEach((raw, index) => {
    const line = raw.replace(/\s+#.*$/, '');
    const n = index + 1;
    if (/^\s*privileged:\s*true\b/.test(line)) add(n, 'privileged', 'a privileged container has full access to the node');
    if (/^\s*allowPrivilegeEscalation:\s*true\b/.test(line)) add(n, 'privileged', 'the container may gain more privileges than it starts with');
    if (/^\s*runAsUser:\s*0\b/.test(line)) add(n, 'root', 'the container runs as root');
    if (/^\s*runAsNonRoot:\s*false\b/.test(line)) add(n, 'root', '`runAsNonRoot: false` allows a root container');
    if (/^\s*host(Network|PID|IPC):\s*true\b/.test(line)) add(n, 'host', `\`${/host\w+/.exec(line)[0]}: true\` shares the node's namespace`);
    if (/^\s*hostPath:/.test(line)) add(n, 'host', 'a `hostPath` volume mounts the node\'s file system');
    const image = /^\s*-?\s*image:\s*["']?([^"'\s]+)/.exec(line);
    if (image && !image[1].includes('@sha256:')) {
      const name = image[1].split('/').pop();
      if (!name.includes(':')) add(n, 'image-tag', `\`${image[1]}\` has no tag, so it runs whatever \`latest\` is`);
      else if (name.endsWith(':latest')) add(n, 'image-tag', `\`${image[1]}\` uses the \`latest\` tag, which changes under you`);
    }
  });
  const containers = lines.findIndex(line => /^\s*containers:\s*$/.test(line));
  if (containers !== -1 && !/^\s*limits:\s*$/m.test(text)) add(containers + 1, 'limits', 'no container sets resource limits, so one can starve the node');
  return problems.sort((a, b) => a.line - b.line);
}

// Each fenced block in Markdown, checked by its language tag.
function checkMarkdown(text) {
  const problems = [];
  const lines = text.split('\n');
  for (let i = 0; i < lines.length; i++) {
    const open = /^\s*(`{3,}|~{3,})\s*([\w-]*)/.exec(lines[i]);
    if (!open) continue;
    let end = i + 1;
    while (end < lines.length && !new RegExp(`^\\s*${open[1][0]}{${open[1].length},}\\s*$`).test(lines[end])) end++;
    const body = lines.slice(i + 1, end).join('\n');
    const language = open[2].toLowerCase();
    const found = ['hcl', 'terraform', 'tf'].includes(language) ? checkTerraform(body)
      : ['yaml', 'yml'].includes(language) ? checkFile('block.yaml', body) : [];
    problems.push(...found.map(problem => ({ ...problem, line: problem.line + i + 1 })));
    i = end;
  }
  return problems;
}

export function checkFile(name, text) {
  if (/\.tf$/.test(name)) return checkTerraform(text);
  if (/\.md$/.test(name)) return checkMarkdown(text);
  if (/\.ya?ml$/.test(name)) return /^\s*(kind|apiVersion):/m.test(text) ? checkKubernetes(text) : [];
  return [];
}

function main() {
  const args = process.argv.slice(2);
  const json = args.includes('--json');
  const files = args.filter(arg => arg !== '--json');
  if (!files.length) {
    console.error('Usage: node check-iac.mjs [--json] <file...>');
    process.exit(2);
  }
  const results = [];
  for (const file of files) {
    let text;
    try {
      text = fs.readFileSync(file, 'utf8');
    } catch (error) {
      console.error(`check-iac: cannot read ${file}: ${error.code ?? error.message}`);
      process.exit(2);
    }
    for (const problem of checkFile(file, text)) results.push({ file, ...problem });
  }
  if (json) console.log(JSON.stringify({ files: files.length, problems: results, errors: results.length }, null, 2));
  else {
    for (const p of results) console.log(`${p.file}:${p.line}: ${p.rule}: ${p.message}`);
    console.log(`Checked ${files.length} file(s): ${results.length} problem(s).`);
  }
  process.exit(results.length ? 1 : 0);
}

// Compare real paths, so a symlinked or space-containing path still runs.
if (process.argv[1] && fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url))) main();
