const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const test = require('node:test');

const root = path.resolve(__dirname, 'fixtures', 'stacks');
const checker = path.resolve(__dirname, '..', 'scripts', 'check-repository-instructions.mjs');
const expected = {
  python: ['python -m pytest', 'ruff check'],
  java: ['mvn test', 'mvn package'],
  go: ['go test ./...', 'go build ./...'],
  dotnet: ['dotnet test', 'dotnet build'],
  monorepo: ['npm test --workspaces', 'packages/api/'],
  'no-tests': ['No install, test, lint, build, or CI command exists', 'Verification is unavailable'],
};

for (const [stack, commands] of Object.entries(expected)) {
  test(`${stack} evidence fixture passes and records its true verification boundary`, () => {
    const file = path.join(root, stack, 'AGENTS.md');
    const text = fs.readFileSync(file, 'utf8');
    for (const command of commands) assert.ok(text.includes(command), `${stack}: ${command}`);
    const run = spawnSync(process.execPath, [checker, file], { encoding: 'utf8' });
    assert.equal(run.status, 0, run.stdout + run.stderr);
  });
}
