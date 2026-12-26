const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const dir = path.resolve(__dirname, '..', 'harness', 'adapters');
const read = name => fs.readFileSync(path.join(dir, name), 'utf8');
const COMMAND = /node scripts\/run-scheduled-check\.mjs/;

test('every adapter calls the one scheduled-check command', () => {
  for (const name of fs.readdirSync(dir)) {
    assert.match(read(name), COMMAND, name);
  }
});

test('adapters call no other check or skill script', () => {
  for (const name of fs.readdirSync(dir)) {
    assert.doesNotMatch(read(name), /skills\/[^\s]*\/scripts|check-harness|check-loop/, name);
  }
});

test('the CI adapter pins its actions, is read-only and keeps no credentials', () => {
  const text = read('github-actions-schedule.yml');
  for (const line of text.split('\n').filter(l => l.includes('uses:'))) assert.match(line, /@[0-9a-f]{40} # v/);
  assert.match(text, /permissions:\n  contents: read/);
  assert.match(text, /persist-credentials: false/);
  assert.doesNotMatch(text, /pull_request_target|secrets\./);
});

test('the assistant recipe names no assistant or vendor', () => {
  assert.doesNotMatch(read('assistant-recipe.md').replace(/^#.*$/m, ''), /claude|copilot|cursor|kiro|cline|opencode|gemini|chatgpt|openai|anthropic/i);
});
