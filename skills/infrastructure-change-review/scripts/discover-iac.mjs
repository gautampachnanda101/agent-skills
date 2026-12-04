#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const skip = new Set(['.git', '.terraform', 'node_modules', '.venv', 'vendor', 'dist', 'build']);
const markers = new Map([
  ['Chart.yaml', 'helm'],
  ['kustomization.yaml', 'kustomize'], ['kustomization.yml', 'kustomize'], ['Kustomization', 'kustomize'],
  ['terragrunt.hcl', 'terragrunt'], ['cdktf.json', 'cdktf'],
  ['Pulumi.yaml', 'pulumi'], ['Pulumi.yml', 'pulumi'],
  ['cdk.json', 'cdk'], ['samconfig.toml', 'sam'], ['ansible.cfg', 'ansible'],
  ['bicepconfig.json', 'bicep'],
]);
const versionFiles = new Set([
  '.tool-versions', 'mise.toml', '.mise.toml', '.terraform-version', '.opentofu-version',
  '.terraform.lock.hcl', 'Chart.lock', 'package.json', 'package-lock.json',
  'pnpm-lock.yaml', 'yarn.lock', 'requirements.txt', 'pyproject.toml',
]);

export function discover(root) {
  const resolved = fs.realpathSync(root);
  if (!fs.statSync(resolved).isDirectory()) throw new Error('repository must be a directory');
  const candidates = [];
  const versionSources = [];
  const pipelineSources = [];
  const omitted = [];
  function walk(dir) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      const absolute = path.join(dir, entry.name);
      const relative = path.relative(resolved, absolute).split(path.sep).join('/');
      if (entry.isSymbolicLink()) { omitted.push({ path: relative, reason: 'symlink' }); continue; }
      if (entry.isDirectory()) {
        if (skip.has(entry.name)) omitted.push({ path: relative, reason: 'generated-or-vendored' });
        else walk(absolute);
        continue;
      }
      if (!entry.isFile()) continue;
      let engine = markers.get(entry.name);
      if (/\.tf(?:\.json)?$/.test(entry.name)) engine = 'terraform-or-opentofu';
      if (/\.bicep$/.test(entry.name)) engine = 'bicep';
      if (engine) candidates.push({
        root: path.posix.dirname(relative), engine, evidence: relative, version: 'unresolved',
      });
      if (versionFiles.has(entry.name)) versionSources.push(relative);
      if (/^\.github\/workflows\/.*\.ya?ml$/.test(relative) ||
        ['Makefile', '.gitlab-ci.yml', 'azure-pipelines.yml', 'Jenkinsfile', '.pre-commit-config.yaml'].includes(entry.name)) {
        pipelineSources.push(relative);
      }
    }
  }
  walk(resolved);
  return {
    status: candidates.length ? 'candidates-found' : 'no-recognized-candidates',
    candidates, versionSources, pipelineSources, omitted,
    limitations: [
      'Filename inventory only; no file content or repository code was read or executed.',
      'Nonstandard templates, plain Kubernetes or CloudFormation YAML and wrappers need manual inspection.',
      'Version sources are not resolved versions or proof that a tool is active.',
    ],
  };
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url))) {
  if (process.argv.length !== 3) {
    console.error('Usage: node discover-iac.mjs <repository>');
    process.exitCode = 2;
  } else {
    try { console.log(JSON.stringify(discover(process.argv[2]), null, 2)); }
    catch (error) {
      console.error(`discover-iac: ${error.message}`);
      process.exitCode = 2;
    }
  }
}
