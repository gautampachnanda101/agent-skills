const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const root = path.resolve(__dirname, '..', 'templates', 'project');

const read = relative => fs.readFileSync(path.join(root, relative), 'utf8');

test('project templates cover PR evidence, AI policy, CI, and pre-commit', () => {
  for (const file of ['.github/PULL_REQUEST_TEMPLATE.md', 'AI-USE-POLICY.md', '.github/workflows/guardrails.yml', '.pre-commit-config.yaml']) {
    assert.ok(fs.existsSync(path.join(root, file)), file);
  }
  assert.match(read('.github/PULL_REQUEST_TEMPLATE.md'), /Specification \/ requirements/);
  assert.match(read('.github/PULL_REQUEST_TEMPLATE.md'), /failing-test evidence/i);
  assert.match(read('AI-USE-POLICY.md'), /human owns and reviews/i);
  assert.match(read('AI-USE-POLICY.md'), /Never put in a prompt/);
  assert.match(read('.github/workflows/guardrails.yml'), /permissions:\n  contents: read/);
  assert.match(read('.pre-commit-config.yaml'), /check-traceability/);
});

test('templates cannot be used before release and action policy are reviewed', () => {
  assert.match(read('.pre-commit-config.yaml'), /\{\{AGENT_SKILLS_VERSION\}\}/);
  assert.match(read('.pre-commit-config.yaml'), /\{\{SPEC_PATH\}\}/);
  assert.match(read('.github/workflows/guardrails.yml'), /actions\/checkout@[0-9a-f]{40}/);
  assert.match(read('.github/workflows/guardrails.yml'), /actions\/setup-node@[0-9a-f]{40}/);
  assert.doesNotMatch(read('.github/workflows/guardrails.yml'), /uses: actions\/(checkout|setup-node)@v\d/);
});
