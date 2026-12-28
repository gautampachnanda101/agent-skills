import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { checkCoverage } from '../scripts/check-lifecycle-coverage.mjs';

const script = new URL('../scripts/check-lifecycle-coverage.mjs', import.meta.url).pathname;

function repo({ skills = ['alpha'], recorded = ['alpha'], personas = ['product'], loops = [] } = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'coverage-'));
  for (const skill of skills) {
    fs.mkdirSync(path.join(root, 'skills', skill, 'tests', 'agent-transcripts'), { recursive: true });
    fs.writeFileSync(path.join(root, 'skills', skill, 'SKILL.md'), `---\nname: ${skill}\n---\n`);
  }
  for (const skill of recorded) fs.writeFileSync(path.join(root, 'skills', skill, 'tests', 'agent-transcripts', 'case.json'), '{}');
  fs.mkdirSync(path.join(root, 'docs', 'personas'), { recursive: true });
  for (const persona of personas) fs.writeFileSync(path.join(root, 'docs', 'personas', `${persona}.json`), '{}');
  for (const loop of loops) { fs.mkdirSync(path.dirname(path.join(root, loop)), { recursive: true }); fs.writeFileSync(path.join(root, loop), '# loop\n'); }
  return root;
}
const stage = (over = {}) => ({ id: 'frame-it', title: 'Frame it', skills: ['alpha'], approver: 'product', check: 'A check', ...over });

test('a covered stage passes', () => {
  const root = repo();
  assert.deepEqual(checkCoverage({ stages: [stage()] }, { root }), { problems: [], summary: { stages: 1, covered: 1 } });
});

test('a stage with no skill and no loop fails', () => {
  const { problems } = checkCoverage({ stages: [stage({ skills: [] })] }, { root: repo() });
  assert.deepEqual(problems, ['frame-it: no skill and no loop covers this stage']);
});

test('a loop covers a stage when its file exists, and fails when it does not', () => {
  const root = repo({ loops: ['harness/loops/lifecycle.md'] });
  assert.equal(checkCoverage({ stages: [stage({ skills: [], loop: 'harness/loops/lifecycle.md' })] }, { root }).problems.length, 0);
  assert.deepEqual(checkCoverage({ stages: [stage({ skills: [], loop: 'harness/loops/none.md' })] }, { root }).problems, ['frame-it: loop file does not exist: harness/loops/none.md']);
});

test('a missing skill, a missing recording and a missing persona are each reported', () => {
  const root = repo({ skills: ['alpha', 'beta'], recorded: ['alpha'] });
  assert.deepEqual(checkCoverage({ stages: [stage({ skills: ['ghost'] })] }, { root }).problems, ['frame-it: skill does not exist: ghost']);
  assert.deepEqual(checkCoverage({ stages: [stage({ skills: ['beta'] })] }, { root }).problems, ['frame-it: skill has no recorded passing run: beta']);
  assert.deepEqual(checkCoverage({ stages: [stage({ approver: 'ux-design' })] }, { root }).problems, ['frame-it: approver persona does not exist: ux-design']);
});

test('--fresh fails a skill whose recordings are out of date', () => {
  const root = repo();
  const stale = [{ skill: 'alpha', eval: 'case', why: 'recorded before the skill changed' }];
  assert.equal(checkCoverage({ stages: [stage()] }, { root, fresh: false, stale }).problems.length, 0);
  assert.deepEqual(checkCoverage({ stages: [stage()] }, { root, fresh: true, stale }).problems, ['frame-it: skill has out-of-date recordings: alpha']);
});

test('bad ids, duplicates, missing checks and empty files are rejected', () => {
  const root = repo();
  const { problems } = checkCoverage({ stages: [stage({ id: 'Bad Id' }), stage(), stage(), stage({ id: 'no-check', check: ' ' })] }, { root });
  assert.ok(problems.includes('Bad Id: id must be lower-case words with hyphens'));
  assert.ok(problems.includes('frame-it: duplicate stage id'));
  assert.ok(problems.includes('no-check: missing check'));
  assert.deepEqual(checkCoverage({ stages: [] }, { root }).problems, ['no stages listed']);
  assert.deepEqual(checkCoverage(null, { root }).problems, ['no stages listed']);
});

test('a stage missing a title, an approver or an id is reported', () => {
  const root = repo();
  const { problems } = checkCoverage({ stages: [{ skills: ['alpha'], check: 'c' }, stage({ id: 'x', title: '', approver: '' })] }, { root });
  assert.ok(problems.includes('(no id): id must be lower-case words with hyphens'));
  assert.ok(problems.includes('(no id): missing title'));
  assert.ok(problems.includes('(no id): missing approver'));
  assert.ok(problems.includes('x: missing title'));
  assert.ok(problems.includes('x: missing approver'));
});

test('the command prints a summary, exits 1 on a gap and 0 when covered', () => {
  const root = repo();
  const file = path.join(root, 'docs', 'lifecycle-coverage.json');
  fs.writeFileSync(file, JSON.stringify({ stages: [stage()] }));
  const ok = spawnSync(process.execPath, [script, '--root', root], { encoding: 'utf8' });
  assert.equal(ok.status, 0);
  assert.match(ok.stdout, /1 of 1 stages covered/);
  fs.writeFileSync(file, JSON.stringify({ stages: [stage({ skills: ['ghost'] })] }));
  const bad = spawnSync(process.execPath, [script, '--root', root, '--json'], { encoding: 'utf8' });
  assert.equal(bad.status, 1);
  assert.deepEqual(JSON.parse(bad.stdout).problems, ['frame-it: skill does not exist: ghost']);
});

test('the command exits 2 for a missing or invalid file', () => {
  const root = repo();
  assert.equal(spawnSync(process.execPath, [script, '--root', root], { encoding: 'utf8' }).status, 2);
  const file = path.join(root, 'docs', 'lifecycle-coverage.json');
  fs.writeFileSync(file, '{ nope');
  assert.equal(spawnSync(process.execPath, [script, '--root', root], { encoding: 'utf8' }).status, 2);
});

test('the shipped coverage file is well formed: ids, titles, checks and approvers are present', () => {
  const data = JSON.parse(fs.readFileSync(new URL('../docs/lifecycle-coverage.json', import.meta.url), 'utf8'));
  const ids = new Set();
  for (const s of data.stages) {
    assert.match(s.id, /^[a-z0-9]+(-[a-z0-9]+)*$/);
    assert.ok(!ids.has(s.id), `duplicate ${s.id}`);
    ids.add(s.id);
    assert.ok(s.title && s.check && s.approver, `${s.id} is incomplete`);
    assert.ok(s.skills.length || s.loop, `${s.id} has no skill or loop`);
  }
  assert.ok(data.stages.length >= 35);
});
