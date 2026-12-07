import assert from 'node:assert/strict';
import test from 'node:test';
import { assertCurrentEvidence } from '../scripts/check-release-evidence.mjs';

const current = { verified: [{ skill: 'example', eval: 'case-1', agent: 'claude-code', model: 'opus' }], problems: [] };

test('current behaviour evidence passes and returns assistant/model coverage', () => {
  assert.deepEqual(assertCurrentEvidence(current), current.verified);
});

test('missing or stale behaviour evidence blocks release with actionable detail', () => {
  const evidence = { verified: [], problems: [
    { skill: 'security-review', eval: 'review', why: 'no recording' },
    { skill: 'peer-code-review', eval: 'commit', why: "recorded before the skill's text changed" },
  ] };
  assert.throws(() => assertCurrentEvidence(evidence), error => {
    assert.match(error.message, /2 problem/);
    assert.match(error.message, /security-review#review: no recording/);
    assert.match(error.message, /peer-code-review#commit: recorded before/);
    return true;
  });
});
