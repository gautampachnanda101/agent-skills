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

test('a recording that passed fewer runs than it made is weak, and a minimum rate makes it a problem', () => {
  const lenient = releaseEvidence();
  const weak = lenient.weak.find(item => item.skill === 'specification-review' && item.eval === 'clean-spec');
  assert.deepEqual({ passed: weak.passed, runs: weak.runs }, { passed: 1, runs: 3 });
  assert.equal(lenient.problems.some(problem => /below the minimum/.test(problem.why)), false, 'weak evidence is reported, not blocked, by default');
  const strict = releaseEvidence(undefined, { minRate: 0.5 });
  assert.ok(strict.problems.some(problem => problem.skill === 'specification-review' && /passed 1 of 3 runs, below the minimum 0.5/.test(problem.why)));
});

test('recordings with no pass rate are listed as unmeasured, not rejected', () => {
  const evidence = releaseEvidence();
  assert.ok(evidence.unmeasured.length > 0);
  assert.equal(evidence.unmeasured.includes('specification-review#clean-spec'), false);
});

test('a pass rate is parsed from 1/3 and rejects nonsense', async () => {
  const { parseRate } = await import('../scripts/agent-evals.mjs');
  assert.deepEqual(parseRate('1/3'), { passed: 1, runs: 3 });
  for (const bad of ['0/3', '4/3', '1/0', 'one', '', undefined]) assert.equal(parseRate(bad), null, String(bad));
});

test('saving a pass rate keeps the recording otherwise unchanged', async () => {
  const { saveRate } = await import('../scripts/agent-evals.mjs');
  const os = await import('node:os');
  const path = await import('node:path');
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'rate-')), 'r.json');
  const base = { agent: 'a', model: 'm', skill_version: '1.0.0', skill_digest: 'x', recorded: '2026-01-01', events: [], reply: 'ok', changed: [], files: {} };
  fs.writeFileSync(file, JSON.stringify(base));
  saveRate(file, 2, 3);
  saveRate(file, 3, 3);
  assert.deepEqual(JSON.parse(fs.readFileSync(file, 'utf8')), { ...base, pass_rate: { passed: 3, runs: 3 } });
  fs.rmSync(path.dirname(file), { recursive: true });
});
