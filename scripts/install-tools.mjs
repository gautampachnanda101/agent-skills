#!/usr/bin/env node
/**
 * Installs the pinned command-line tools that the behaviour evals run, so a
 * result does not depend on what happens to be installed on the machine.
 * Versions and SHA-256 checksums are pinned in scripts/tools.json; binaries go
 * to the git-ignored .tools/bin, which agent-evals.mjs puts first on PATH.
 *
 *   node scripts/install-tools.mjs            install every missing tool
 *   node scripts/install-tools.mjs --stale    only tools needed by stale or missing recordings
 *   node scripts/install-tools.mjs --check    report status; exit 1 if any tool is missing
 *   node scripts/install-tools.mjs --pin      fetch the publishers' checksum files into tools.json
 *   --tool <name>                             limit to one tool
 *
 * Needs `unzip` (present on macOS and ubuntu runners). macOS and Linux only.
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { loadCases, staleRecordings } from './agent-evals.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const toolsFile = path.join(root, 'scripts', 'tools.json');
export const defaultPaths = { bin: path.join(root, '.tools', 'bin'), state: path.join(root, '.tools', 'installed.json') };
export const PLATFORMS = ['darwin_amd64', 'darwin_arm64', 'linux_amd64', 'linux_arm64'];

export function loadTools(file = toolsFile) {
  return JSON.parse(fs.readFileSync(file, 'utf8')).tools;
}

export function platformKey(platform = process.platform, arch = process.arch) {
  const systems = { darwin: 'darwin', linux: 'linux' };
  const arches = { x64: 'amd64', arm64: 'arm64' };
  if (!systems[platform] || !arches[arch]) throw new Error(`unsupported platform ${platform}/${arch}; the installer supports macOS and Linux on x64 and arm64`);
  return `${systems[platform]}_${arches[arch]}`;
}

export function expand(template, version, key) {
  const [system, arch] = key.split('_');
  return template.replaceAll('{version}', version).replaceAll('{os}', system).replaceAll('{arch}', arch);
}

/** Parses "<sha256>  <file>" lines, as in SHA256SUMS and checksums.txt, into { file: sha256 }. */
export function parseChecksums(text) {
  const sums = {};
  for (const line of text.split('\n')) {
    const match = /^([0-9a-f]{64})\s+\*?(\S+)\s*$/i.exec(line.trim());
    if (match) sums[match[2]] = match[1].toLowerCase();
  }
  return sums;
}

export function sha256File(file) {
  return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
}

function readState(state) {
  return fs.existsSync(state) ? JSON.parse(fs.readFileSync(state, 'utf8')) : {};
}

/** 'ok' when the pinned version's binary is installed, else why not. */
export function toolStatus(name, spec, paths = defaultPaths) {
  if (!fs.existsSync(path.join(paths.bin, spec.binary))) return 'missing';
  return readState(paths.state)[name]?.version === spec.version ? 'ok' : 'wrong version';
}

/** The pinned tools that the given skill#eval cases run, from their allowed commands. */
export function requiredTools(cases, tools = loadTools()) {
  const byBinary = new Map(Object.entries(tools).map(([name, spec]) => [spec.binary, name]));
  const needed = new Set();
  for (const item of cases) {
    const [skill, id] = item.split('#');
    for (const evalCase of loadCases(skill)?.evals ?? []) {
      if (evalCase.id !== id) continue;
      for (const command of evalCase.allow?.run ?? []) {
        const first = command.trim().split(/\s+/)[0];
        if (byBinary.has(first)) needed.add(byBinary.get(first));
      }
    }
  }
  return [...needed].sort();
}

export function missingTools(cases, tools = loadTools(), paths = defaultPaths) {
  return requiredTools(cases, tools)
    .map(name => ({ name, version: tools[name].version, status: toolStatus(name, tools[name], paths) }))
    .filter(entry => entry.status !== 'ok');
}

async function downloadFile(url, dest) {
  if (!url.startsWith('https://')) throw new Error(`refusing a non-https download: ${url}`);
  const response = await fetch(url);
  if (!response.ok) throw new Error(`download failed: HTTP ${response.status} for ${url}`);
  fs.writeFileSync(dest, Buffer.from(await response.arrayBuffer()));
}

function unzipFile(archive, member, destDir) {
  try {
    execFileSync('unzip', ['-o', '-j', archive, member, '-d', destDir], { stdio: 'pipe' });
  } catch (error) {
    throw new Error(error.code === 'ENOENT' ? 'unzip is required to install tools' : `could not extract ${member}: ${String(error.stderr ?? error.message).trim()}`);
  }
}

/** Downloads, checks the pinned SHA-256, extracts, and records one tool. The seams exist for tests. */
export async function installTool(name, spec, { key = platformKey(), paths = defaultPaths, download = downloadFile, unzip = unzipFile } = {}) {
  const expected = spec.sha256?.[key];
  if (!expected) throw new Error(`${name} ${spec.version} has no pinned checksum for ${key}; run: node scripts/install-tools.mjs --pin`);
  const work = fs.mkdtempSync(path.join(os.tmpdir(), `install-${name}-`));
  try {
    const archive = path.join(work, expand(spec.archive, spec.version, key));
    await download(expand(spec.url, spec.version, key), archive);
    const actual = sha256File(archive);
    if (actual !== expected) throw new Error(`${name} checksum mismatch: expected ${expected}, got ${actual}. Nothing was installed.`);
    unzip(archive, spec.binary, work);
    const extracted = path.join(work, spec.binary);
    if (!fs.existsSync(extracted)) throw new Error(`${name} archive did not contain ${spec.binary}`);
    fs.mkdirSync(paths.bin, { recursive: true });
    fs.copyFileSync(extracted, path.join(paths.bin, spec.binary));
    fs.chmodSync(path.join(paths.bin, spec.binary), 0o755);
    const state = readState(paths.state);
    state[name] = { version: spec.version, sha256: actual };
    fs.mkdirSync(path.dirname(paths.state), { recursive: true });
    fs.writeFileSync(paths.state, JSON.stringify(state, null, 2) + '\n');
  } finally {
    fs.rmSync(work, { recursive: true, force: true });
  }
}

/** Installs the named tools that are not already installed at the pinned version. */
export async function installTools(names, options = {}) {
  const tools = options.tools ?? loadTools();
  const paths = options.paths ?? defaultPaths;
  const installed = [];
  for (const name of names) {
    if (!tools[name]) throw new Error(`unknown tool ${name}; see scripts/tools.json`);
    if (toolStatus(name, tools[name], paths) === 'ok') continue;
    await installTool(name, tools[name], { ...options, paths });
    installed.push(name);
  }
  return installed;
}

/** Fills each tool's sha256 map from its publisher's checksum file. */
export async function pinTools(file = toolsFile, fetchText = async url => {
  if (!url.startsWith('https://')) throw new Error(`refusing a non-https URL: ${url}`);
  const response = await fetch(url);
  if (!response.ok) throw new Error(`could not fetch ${url}: HTTP ${response.status}`);
  return response.text();
}) {
  const data = JSON.parse(fs.readFileSync(file, 'utf8'));
  for (const [name, spec] of Object.entries(data.tools)) {
    const sums = parseChecksums(await fetchText(expand(spec.checksums_url, spec.version, 'linux_amd64')));
    const pinned = {};
    for (const key of PLATFORMS) {
      const archive = expand(spec.archive, spec.version, key);
      if (!sums[archive]) throw new Error(`${name} ${spec.version}: no checksum for ${archive} in ${expand(spec.checksums_url, spec.version, key)}`);
      pinned[key] = sums[archive];
    }
    spec.sha256 = pinned;
  }
  fs.writeFileSync(file, JSON.stringify(data, null, 2) + '\n');
  return data.tools;
}

const HELP = `Usage: node scripts/install-tools.mjs [--stale | --check | --pin] [--tool <name>]

  (no option)  Install every missing tool at its pinned version
  --stale      Only the tools that stale or missing recordings need
  --for <case> Only the tools that one skill#eval case runs
  --check      Report each tool's status; exit 1 if any is missing
  --pin        Write the publishers' SHA-256 checksums into scripts/tools.json
  --tool       Limit to one tool`;

async function main() {
  const args = process.argv.slice(2);
  const known = new Set(['--stale', '--check', '--pin', '--tool', '--for', '--help']);
  const valueOf = flag => {
    const index = args.indexOf(flag);
    return index === -1 ? null : { value: args[index + 1], index: index + 1 };
  };
  const toolArg = valueOf('--tool');
  const forArg = valueOf('--for');
  const only = toolArg?.value ?? null;
  const consumed = new Set([toolArg?.index, forArg?.index]);
  const unknown = args.filter((arg, index) => arg.startsWith('--') ? !known.has(arg) : !consumed.has(index));
  if (unknown.length || (toolArg && !only) || (forArg && !forArg.value)) {
    console.error(`install-tools: unexpected argument ${unknown[0] ?? 'a flag needs a value'}\n${HELP}`);
    process.exit(2);
  }
  if (args.includes('--help')) return console.log(HELP);

  if (args.includes('--pin')) {
    const tools = await pinTools();
    for (const [name, spec] of Object.entries(tools)) console.log(`pinned ${name} ${spec.version} for ${Object.keys(spec.sha256).join(', ')}`);
    console.log('Review scripts/tools.json and commit it. The checksums come from each publisher\'s own checksum file; signatures are not verified.');
    return;
  }

  const tools = loadTools();
  let names = Object.keys(tools);
  if (args.includes('--stale')) names = requiredTools(staleRecordings().map(item => `${item.skill}#${item.eval}`), tools);
  if (forArg) names = requiredTools([forArg.value], tools);
  if (only) {
    if (!tools[only]) throw new Error(`unknown tool ${only}; see scripts/tools.json`);
    names = names.filter(name => name === only);
  }
  if (!names.length) return console.log('No tools are needed.');

  if (args.includes('--check')) {
    let missing = false;
    for (const name of names) {
      const status = toolStatus(name, tools[name]);
      if (status !== 'ok') missing = true;
      console.log(`${name} ${tools[name].version}: ${status}`);
    }
    process.exit(missing ? 1 : 0);
  }

  const installed = await installTools(names);
  for (const name of names) console.log(`${name} ${tools[name].version}: ${installed.includes(name) ? 'installed' : 'already installed'} (${path.relative(root, defaultPaths.bin)})`);
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url))) {
  main().catch(error => {
    console.error(`install-tools: ${error.message}`);
    process.exit(1);
  });
}
