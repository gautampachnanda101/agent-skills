'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const packageName = '@gpachnanda/agent-skills';
const semver = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;

function releasePlan(before, current) {
  if (current.name !== packageName || current.private !== false ||
      current.publishConfig?.access !== 'public' || !semver.test(current.version)) {
    throw new Error('Expected the public scoped agent-skills package with a stable X.Y.Z version');
  }
  if (!semver.test(before.version)) {
    throw new Error('The previous package must have a stable X.Y.Z version');
  }
  if (before.version === current.version) return { publish: false, version: current.version };
  if (before.name !== packageName) {
    throw new Error('The previous commit must contain the same scoped package and a stable version; merge package setup before its first release bump');
  }
  const oldParts = before.version.split('.').map(BigInt);
  const newParts = current.version.split('.').map(BigInt);
  const different = newParts.findIndex((part, i) => part !== oldParts[i]);
  if (newParts[different] < oldParts[different]) throw new Error('npm package version must increase');
  return { publish: true, version: current.version };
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
  const plan = releasePlan(before, current);
  console.log(plan.publish ? `Publish ${packageName}@${plan.version}` : `No npm version change (${plan.version}); skipping publication`);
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
