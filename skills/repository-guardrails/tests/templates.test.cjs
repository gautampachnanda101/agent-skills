const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const root = path.resolve(__dirname, '..');
const parse = relative => JSON.parse(fs.readFileSync(path.join(root, relative), 'utf8'));
const text = relative => JSON.stringify(parse(relative)).toLowerCase();
const productionTokens = ['terraform', 'tofu', 'kubectl', 'helm', 'migrate', 'deploy', 'cloudformation'];

const staticTemplates = [
  'templates/kiro/agent.json',
  'templates/claude/settings.json',
  'templates/cline/guardrails.json',
  'templates/opencode/opencode.json',
];

for (const file of staticTemplates) {
  test(`${file} covers edits, production families, and review denies`, () => {
    const value = parse(file);
    const body = text(file);
    for (const token of [...productionTokens, 'git push', 'git merge', 'gh pr merge']) assert.ok(body.includes(token), `${file}: ${token}`);
    if (file.includes('claude')) {
      assert.ok(value.permissions.ask.includes('Edit'));
      assert.ok(value.permissions.ask.includes('Write'));
      assert.ok(value.permissions.deny.includes('Bash(git push:*)'));
    } else if (file.includes('kiro')) {
      assert.ok(value.permissions.rules.some(rule => rule.capability === 'write' && rule.effect === 'ask'));
      assert.ok(value.permissions.rules.some(rule => rule.effect === 'deny' && rule.match.includes('git push *')));
    } else if (file.includes('cline')) {
      assert.equal(value.toolPolicies.editor.autoApprove, false);
      assert.ok(value.commandPermissions.deny.includes('git push *'));
    } else {
      assert.ok(value.permissions.some(rule => rule.action === 'edit' && rule.effect === 'ask'));
      assert.ok(value.permissions.some(rule => rule.resource === 'git push *' && rule.effect === 'deny'));
    }
  });
}

for (const [file, event] of [
  ['templates/copilot/hooks.json', 'preToolUse'],
  ['templates/cursor/hooks.json', 'beforeShellExecution'],
]) {
  test(`${file} installs a portable deterministic hook`, () => {
    const value = parse(file);
    const hook = value.hooks[event][0];
    assert.match(hook.command, /check-guardrails\.mjs --hook (copilot|cursor)/);
    assert.match(hook.command, /\.github\/guardrails\/manifest\.json/);
  });
}

test('all documented assistant targets have one template and no task 10 files exist', () => {
  const guide = fs.readFileSync(path.join(root, 'guides', 'assistant-permissions.md'), 'utf8');
  for (const assistant of ['Copilot', 'Cursor', 'Kiro', 'Claude Code', 'Cline', 'OpenCode']) assert.match(guide, new RegExp(assistant));
  const deferred = ['pull-request-template', 'ci.yml', 'pre-commit-config.yaml', 'ai-policy.md'];
  for (const name of deferred) assert.equal(fs.existsSync(path.join(root, 'templates', name)), false);
});
