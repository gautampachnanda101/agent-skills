import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import { assertCurrentEvidence, releaseEvidence } from '../scripts/check-release-evidence.mjs';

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

test('synthetic grader fixtures do not replace missing release recordings', () => {
  const skill = 'repository-instructions-author';
  const testsDir = new URL(`../skills/${skill}/tests/`, import.meta.url);
  const evidence = releaseEvidence();
  for (const file of fs.readdirSync(new URL('contract-fixtures/', testsDir))) {
    const id = file.replace(/\.json$/, '');
    if (fs.existsSync(new URL(`agent-transcripts/${file}`, testsDir))) continue;
    assert.ok(evidence.problems.some(problem => problem.skill === skill && problem.eval === id && problem.why === 'no recording'), id);
    assert.ok(!evidence.verified.some(item => item.skill === skill && item.eval === id), id);
    assert.throws(() => assertCurrentEvidence(evidence), /no recording/);
  }
});
