const path = require('node:path');
const { spawnSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const args = process.argv.slice(2);
if (args.length > 1 || (args[0] && args[0].startsWith('-'))) {
  console.error('Usage: node scripts/verify-local.cjs [base-ref]');
  process.exit(2);
}

const base = args[0] ?? 'origin/main';
const steps = [
  ['Validate pre-commit configuration', 'pre-commit', ['validate-config', '.pre-commit-config.yaml']],
  ['Run pre-commit checks', 'pre-commit', ['run', '--all-files']],
  ['Run skill smoke checks', 'make', ['skill-smoke', 'COLOR=never']],
  ['Check committed versions against base', process.execPath, ['scripts/check-versions.mjs', '--base', base]],
];

console.log(`Verifying ${root} against ${base}. Pre-commit fixers may modify files.`);
for (const [label, command, commandArgs] of steps) {
  console.log(`\n==> ${label}`);
  const result = spawnSync(command, commandArgs, { cwd: root, stdio: 'inherit' });
  if (result.error) {
    console.error(`${label}: ${result.error.message}`);
    process.exit(1);
  }
  if (result.status !== 0) {
    console.error(`${label} failed${result.signal ? ` (${result.signal})` : ` (exit ${result.status})`}.`);
    process.exit(result.status || 1);
  }
}
console.log('\nLocal verification passed.');
