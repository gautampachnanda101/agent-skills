'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const packageName = '@gpachnanda/agent-skills';
const semver = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;

function validatePackages(before, current) {
  if (current.name !== packageName || current.private !== false ||
      current.publishConfig?.access !== 'public' || !semver.test(current.version)) {
    throw new Error('Expected the public scoped agent-skills package with a stable X.Y.Z version');
  }
  if (!semver.test(before.version)) {
    throw new Error('The previous package must have a stable X.Y.Z version');
  }
  if (before.name !== packageName) {
    throw new Error('The previous commit must contain the same scoped package and a stable version; merge package setup before its first release bump');
  }
}

function compareVersions(left, right) {
  const a = left.split('.').map(BigInt);
  const b = right.split('.').map(BigInt);
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return a[i] < b[i] ? -1 : 1;
  }
  return 0;
}

function releasePlan(before, current, publishedVersions) {
  validatePackages(before, current);
  if (!Array.isArray(publishedVersions) || !publishedVersions.length ||
      publishedVersions.some(version => typeof version !== 'string')) {
    throw new Error('Could not verify published npm versions');
  }
  const stable = publishedVersions.filter(version => semver.test(version));
  if (!stable.length) throw new Error('Could not verify published npm versions: no stable version found');
  const latest = stable.reduce((highest, version) =>
    compareVersions(version, highest) > 0 ? version : highest);
  const comparison = compareVersions(current.version, latest);
  if (comparison < 0) {
    throw new Error(`npm package version must be newer than the highest published stable version (${latest})`);
  }
  return { publish: comparison > 0, version: current.version };
}

function main() {
  const base = process.env.RELEASE_BASE;
  if (!base || !/^[0-9a-f]{40}$/.test(base) || /^0+$/.test(base)) {
    throw new Error('RELEASE_BASE must be the full previous push commit SHA');
  }
  const root = path.resolve(__dirname, '..');
  const before = JSON.parse(execFileSync('git', ['show', `${base}:package.json`], {
    cwd: root, encoding: 'utf8',
  }));
  const current = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
  validatePackages(before, current);
  const publishedVersions = JSON.parse(execFileSync('npm', [
    'view', packageName, 'versions', '--json', '--registry', 'https://registry.npmjs.org',
  ], { cwd: root, encoding: 'utf8', timeout: 60_000 }));
  const plan = releasePlan(before, current, publishedVersions);
  console.log(plan.publish ? `Publish ${packageName}@${plan.version}` : `npm version ${plan.version} is already published; skipping publication`);
  if (process.env.GITHUB_OUTPUT) {
    fs.appendFileSync(process.env.GITHUB_OUTPUT, `publish=${plan.publish}\nversion=${plan.version}\n`);
  }
}

module.exports = { releasePlan };
if (require.main === module) {
  try { main(); } catch (error) {
    console.error(`npm-release-plan: ${error.message}`);
    process.exitCode = 1;
  }
}
