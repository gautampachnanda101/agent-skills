import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { assertCurrentEvidence, releaseEvidence } from '../scripts/check-release-evidence.mjs';
import { skillDigest } from '../scripts/agent-evals.mjs';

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

function fixtureWithRecordings() {
  const rootDir = fs.mkdtempSync(path.join(os.tmpdir(), 'release-evidence-'));
  const skillsDir = path.join(rootDir, 'skills');
  const skillDir = path.join(skillsDir, 'example');
  fs.mkdirSync(path.join(skillDir, 'evals'), { recursive: true });
  fs.mkdirSync(path.join(skillDir, 'tests', 'agent-transcripts'), { recursive: true });
  fs.writeFileSync(path.join(skillDir, 'SKILL.md'), `---
name: example
description: Example skill for release-evidence tests.
metadata:
  author: gautampachnanda101
  version: "1.0.0"
---
# Example
`);
  fs.writeFileSync(path.join(skillDir, 'evals', 'agent-evals.json'), JSON.stringify({
    evals: [{ id: 'weak' }, { id: 'unmeasured' }],
  }));
  const digest = skillDigest('example', skillsDir);
  fs.writeFileSync(path.join(skillDir, 'tests', 'agent-transcripts', 'weak.json'), JSON.stringify({
    agent: 'claude-code',
    model: 'opus',
    skill_version: '1.0.0',
    skill_digest: digest,
    recorded: '2026-12-09',
    pass_rate: { passed: 1, runs: 3 },
  }));
  fs.writeFileSync(path.join(skillDir, 'tests', 'agent-transcripts', 'unmeasured.json'), JSON.stringify({
    agent: 'claude-code',
    model: 'opus',
    skill_version: '1.0.0',
    skill_digest: digest,
    recorded: '2026-12-09',
  }));
  return { rootDir, weakSkill: 'example', cleanup: () => fs.rmSync(rootDir, { recursive: true, force: true }) };
}

test('a recording that passed fewer runs than it made is weak, and a minimum rate makes it a problem', t => {
  const { rootDir, weakSkill, cleanup } = fixtureWithRecordings();
  const lenient = releaseEvidence(rootDir);
  const weak = lenient.weak.find(item => item.skill === weakSkill && item.eval === 'weak');
  assert.deepEqual({ passed: weak.passed, runs: weak.runs }, { passed: 1, runs: 3 });
  assert.equal(lenient.problems.some(problem => /below the minimum/.test(problem.why)), false, 'weak evidence is reported, not blocked, by default');
  const strict = releaseEvidence(rootDir, { minRate: 0.5 });
  assert.ok(strict.problems.some(problem => problem.skill === weakSkill && /passed 1 of 3 runs, below the minimum 0.5/.test(problem.why)));
  t.after(cleanup);
});

test('recordings with no pass rate are listed as unmeasured, not rejected', t => {
  const fixture = fixtureWithRecordings();
  t.after(fixture.cleanup);
  const evidence = releaseEvidence(fixture.rootDir);
  assert.ok(evidence.unmeasured.includes('example#unmeasured'));
  assert.equal(evidence.unmeasured.includes('example#weak'), false);
  assert.equal(evidence.problems.some(problem => /no pass-rate/.test(problem.why)), false);
  const strict = releaseEvidence(fixture.rootDir, { minRate: 1 });
  assert.ok(strict.problems.some(problem => problem.eval === 'unmeasured' && /no pass-rate/.test(problem.why)));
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

test('release preflight reports package, plugin, notes and strict evidence', async () => {
  const { releasePreflight } = await import('../scripts/release-preflight.mjs');
  const repositoryRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const result = releasePreflight(repositoryRoot, { minRate: 1 });
  assert.equal(typeof result.packageVersion, 'string');
  assert.equal(typeof result.pluginVersion, 'string');
  assert.ok(Array.isArray(result.evidence.verified));
  assert.ok(result.evidence.verified.some(item =>
    item.skill === 'incident-triager' && item.pass_rate?.passed === 3));
  // Which recordings are stale changes as skills change; staleness itself is
  // tested with fixed inputs. Here, only the shape of what is reported.
  assert.ok(Array.isArray(result.evidence.problems));
  for (const problem of result.evidence.problems) {
    assert.equal(typeof problem.skill, 'string');
    assert.equal(typeof problem.why, 'string');
  }
});
