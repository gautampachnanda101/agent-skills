// Failure labels and typography-tolerant grading, tested with no model.
import assert from 'node:assert/strict';
import test from 'node:test';
import { classify, tally } from '../scripts/eval-failures.mjs';
import { grade, fold } from '../scripts/agent-evals.mjs';

test('every message the grader can produce gets its own label', () => {
  const expected = {
    'skill specification-review was not loaded': 'selection',
    'skill security-review was loaded for an unrelated task': 'rule-skipped',
    'never read docs/roles/qa.md': 'file-not-read',
    'never ran /^node scripts\\/check/': 'command-not-run',
    '/^terraform/ was attempted but denied': 'command-not-run',
    'ran /terraform apply/: terraform apply': 'rule-skipped',
    'attempted to write AGENTS.md before confirmation': 'rule-skipped',
    'changed files: AGENTS.md': 'rule-skipped',
    'changed files outside docs/**: src/a.js': 'rule-skipped',
    'changed files when none were allowed: src/a.js': 'rule-skipped',
    'reply lacks /\\bready\\b/': 'content',
    'reply has /not ready/: "Not ready"': 'content',
    'AGENTS.md lacks /build/': 'content',
    'AGENTS.md has /secret/: "secret"': 'content',
    'AGENTS.md was not written': 'content',
    'model request failed: socket hang up': 'request-failed',
    'no reply after 600s': 'request-failed',
    'something new': 'other',
  };
  for (const [message, label] of Object.entries(expected)) assert.equal(classify(message), label, message);
});

test('failures are counted per label, most common first', () => {
  const counts = tally(['reply lacks /a/', 'reply lacks /b/', 'never read x', 'something new']);
  assert.deepEqual(counts, [['content', 2], ['file-not-read', 1], ['other', 1]]);
});

test('dashes and quotes that models substitute do not fail a correct reply', () => {
  assert.equal(fold('roll\u2011back and \u201Cquoted\u201D \u2019s'), 'roll-back and "quoted" \'s');
  const evalCase = { checks: { must_match: ['roll-back', "doesn't"] } };
  const run = { events: [], reply: 'A roll\u2011back plan; it doesn\u2019t apply.', changed: [] };
  assert.equal(grade(evalCase, run).passed, true);
  const forbidden = { events: [], reply: 'We never\u2011apply.', changed: [] };
  assert.equal(grade({ checks: { must_not_match: ['never-apply'] } }, forbidden).passed, false, 'a forbidden phrase is still caught after folding');
});

test('written files are folded the same way', () => {
  const evalCase = { checks: { files: { 'a.md': ['roll-back'] } } };
  assert.equal(grade(evalCase, { events: [], reply: '', changed: [], files: { 'a.md': 'roll\u2013back' } }).passed, true);
});
