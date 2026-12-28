const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');

const scripts = path.resolve(__dirname, '..', 'scripts');
const load = name => import(path.join(scripts, name));

function repo(files) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'harness-'));
  for (const [name, text] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(root, name)), { recursive: true });
    fs.writeFileSync(path.join(root, name), text);
  }
  return root;
}

const fm = text => `---\n${text}\n---\nbody\n`;
const sha = text => crypto.createHash('sha256').update(text).digest('hex');

const checkFile = fm('name: lint\ncommand: node tools/lint.mjs {file}\nseverity: error\nruns: [in-ci]\ntimeout_seconds: 30');
// A workflow in the format decision 0014 sets out, with the harness's own fields
// (checks, baseline) added to a stage, and the personas and skills it names.
const flow = (mutate = x => x) => JSON.stringify(mutate({
  name: 'flow',
  stages: [
    { id: 'write', persona: 'writer', skill: 'author', reads: [], writes: ['out/a.md'], gate: 'approved a', checks: ['lint'], baseline: ['documentation'] },
    { id: 'review', persona: 'checker', skill: 'reviewer', reads: ['out/a.md'], writes: ['out/b.md'], check: 'node tools/lint.mjs out/b.md' },
  ],
}));
const track = (extra = '') => fm(`name: main\ndescription: d\nworkflow: flow\n${extra}`);
const base = (over = {}) => ({
  'tools/lint.mjs': '',
  'harness/checks/lint.md': checkFile,
  'docs/workflows/flow.json': flow(),
  'docs/personas/writer.json': '{}',
  'docs/personas/checker.json': '{}',
  'skills/author/SKILL.md': 'x',
  'skills/reviewer/SKILL.md': 'x',
  'harness/tracks/main.md': track(),
  ...over,
});

test('the bank\'s own harness has no problems', async () => {
  const { check } = await load('check-harness.mjs');
  assert.deepEqual(check({ root: path.resolve(__dirname, '..') }), []);
});

test('the front matter reader handles lists, maps and nested items', async () => {
  const { parseFrontMatter, FormatError } = await load('harness-lib.mjs');
  const { data } = parseFrontMatter(fm(`a: 1
b: "x y"
c: [p, q]
d: { n: 3, m: [1, 2] }
e: true
# comment
f:
  - one
  - id: x
    k: v
  - { id: y }
g:
  h: z
i: null
j:
- bare
-`));
  assert.deepEqual(data, { a: 1, b: 'x y', c: ['p', 'q'], d: { n: 3, m: [1, 2] }, e: true, f: ['one', { id: 'x', k: 'v' }, { id: 'y' }], g: { h: 'z' }, i: null, j: ['bare', null] });
  for (const bad of ['no front matter', fm(''), fm('\tk: v'), fm('just text'), fm('a: {b}'), fm('a: 1\n    b: 2')]) {
    assert.throws(() => parseFrontMatter(bad), FormatError);
  }
});

test('working days skip weekends and the window follows severity and impact', async () => {
  const { addWorkingDays, isoDate, reviewWindowDays } = await load('harness-lib.mjs');
  assert.equal(isoDate(addWorkingDays(new Date('2026-12-25T00:00:00Z'), 2)), '2026-12-29');
  assert.equal(reviewWindowDays('critical', 'production'), 1);
  assert.equal(reviewWindowDays('critical', 'internal'), 2);
  assert.equal(reviewWindowDays('high', 'customer-data'), 2);
  assert.equal(reviewWindowDays('high', 'none'), 3);
  assert.equal(reviewWindowDays('medium', 'none'), 5);
  assert.equal(reviewWindowDays('low', 'none'), null);
});

test('a valid harness passes', async () => {
  const { check } = await load('check-harness.mjs');
  assert.deepEqual(check({ root: repo(base()) }), []);
});

test('missing harness folder and broken files are reported', async () => {
  const { check } = await load('check-harness.mjs');
  assert.match(check({ root: repo({ 'x': '' }) }).join('\n'), /no harness folder/);
  const root = repo(base({ 'harness/tracks/main.md': 'nothing', 'harness/checks/other.md': fm('name: lint\ncommand: node tools/lint.mjs\nseverity: error') }));
  const out = check({ root }).join('\n');
  assert.match(out, /main.md: missing front matter/);
  assert.match(out, /name "lint" must match the file name "other"/);
  assert.match(check({ root: repo({ 'harness/checks/lint.md': checkFile, 'tools/lint.mjs': '' }) }).join('\n'), /no workflow files/);
});

test('check files: severity, run times, timeout and commands are validated', async () => {
  const { check } = await load('check-harness.mjs');
  const bad = (command, extra = '') => check({ root: repo(base({ 'harness/checks/lint.md': fm(`name: lint\ncommand: ${command}\nseverity: error\n${extra}`) })) }).join('\n');
  assert.match(bad('node tools/lint.mjs; rm -rf x'), /shell operator/);
  assert.match(bad('sh tools/lint.mjs'), /only "node <script>"/);
  assert.match(bad('node'), /does not name a script/);
  assert.match(bad('node --check'), /does not name a script/);
  assert.match(bad('node ../outside.mjs'), /outside the repository/);
  assert.match(bad('node tools/missing.mjs'), /does not exist/);
  assert.match(bad('node tools/lint.mjs', 'runs: [sometimes]'), /unknown run time "sometimes"/);
  assert.match(bad('node tools/lint.mjs', 'timeout_seconds: 0'), /timeout_seconds/);
  const sev = check({ root: repo(base({ 'harness/checks/lint.md': fm('name: lint\ncommand: node tools/lint.mjs\nseverity: loud') })) }).join('\n');
  assert.match(sev, /severity must be error or warning/);
  assert.match(check({ root: repo(base({ 'harness/checks/lint.md': fm('name: lint\nseverity: error') })) }).join('\n'), /missing "command"/);
});

test('workflow rules: the shared checker, then the harness fields on a stage', async () => {
  const { check } = await load('check-harness.mjs');
  const wf = text => check({ root: repo(base({ 'docs/workflows/flow.json': text })) }).join('\n');
  const stage = over => ({ id: 'a', persona: 'writer', skill: 'author', writes: [], gate: 'approved', ...over });
  const only = (...stages) => flow(x => ({ ...x, stages }));
  assert.match(wf(only(stage({ gate: undefined }))), /neither check nor gate/);
  assert.match(wf(only(stage(), stage())), /duplicate stage id: a/);
  assert.match(wf(only(stage({ checks: ['nope'] }))), /check "nope", which has no file/);
  assert.match(wf(only(stage({ baseline: ['vibes'] }))), /unknown baseline gate "vibes"/);
  assert.match(wf(only(stage({ reviewer: 'anyone' }))), /reviewer must be "not-author"/);
  assert.match(wf(only(stage({ id: 'Bad Id' }))), /needs a lower-case id/);
  assert.match(wf(only(stage({ persona: 'ghost', skill: 'ghost' }))), /unknown persona ghost[\s\S]*unknown skill ghost/);
  assert.match(wf(flow(x => ({ name: x.name }))), /workflow has no stages/);
  assert.match(wf(flow(x => ({ ...x, name: 'other' }))), /name "other" must match the file name "flow"/);
  assert.match(wf('{ nope'), /is not valid JSON/);
});

test('track rules: unknown workflow, stages and loops, and baseline gates', async () => {
  const { check } = await load('check-harness.mjs');
  const tr = text => check({ root: repo(base({ 'harness/tracks/main.md': text })) }).join('\n');
  assert.match(tr(fm('name: main\ndescription: d\nworkflow: gone')), /workflow "gone" has no file/);
  assert.match(tr(track('skip: [ghost]\nrequire: [phantom]\ngates: [spirit]')), /"gates" are set by the workflow's stages[\s\S]*skips "ghost"[\s\S]*requires "phantom"/);
  assert.match(tr(track('skip: [write]')), /skips "write", which carries the baseline gate "documentation"/);
  assert.equal(tr(track('skip: [review]')), '');
  assert.match(tr(track('loops:\n  fix: { rounds: 0 }\n  wander: { rounds: 2 }')), /needs rounds from 1 to 10[\s\S]*unknown loop "wander"/);
  assert.match(check({ root: repo(base({ 'harness/loops/fix.md': fm('name: fix\nrounds: 99'), 'harness/loops/odd.md': fm('name: odd\nrounds: 2') })) }).join('\n'), /needs rounds from 1 to 10[\s\S]*unknown loop "odd"/);
});

test('relaxations need an accepted, signed, unexpired record that cites a report', async () => {
  const { check } = await load('check-harness.mjs');
  const record = (over = {}) => {
    const fields = { Status: 'Accepted', Gate: 'documentation', Track: 'main', Report: 'reports/gates.md', 'Accepted by': 'Dana', Expires: '2027-06-01', ...over };
    return `# 0099. Relax\n\n${Object.entries(fields).filter(([, v]) => v !== null).map(([k, v]) => `- **${k}:** ${v}`).join('\n')}\n`;
  };
  const run = (over, relax = 'relax:\n  - { gate: documentation, record: docs/decisions/0099.md }') => check({
    root: repo(base({ 'harness/tracks/main.md': track(`skip: [write]\n${relax}`), 'reports/gates.md': 'r', 'docs/decisions/0099.md': record(over) })),
    today: '2026-12-27',
  }).join('\n');
  assert.equal(run({}), '');
  assert.match(run({ Status: 'Proposed' }), /"Proposed", not Accepted/);
  assert.match(run({ Gate: 'full-ci' }), /does not name the gate/);
  assert.match(run({ Track: 'other' }), /not scoped to the track/);
  assert.match(run({ Report: 'reports/none.md' }), /cites no gate report/);
  assert.match(run({ Report: null }), /cites no gate report/);
  assert.match(run({ 'Accepted by': null }), /not signed/);
  assert.match(run({ Expires: null }), /no expiry date/);
  assert.match(run({ Expires: 'soon' }), /no expiry date/);
  assert.match(run({ Expires: '2026-01-01' }), /expired on 2026-01-01/);
  assert.match(run({}, 'relax:\n  - { gate: documentation, record: docs/decisions/none.md }'), /no decision record/);
  assert.match(run({}, 'relax:\n  - { gate: vibes, record: x }'), /unknown gate "vibes"/);
  for (const gate of ['no-secrets', 'person-merges', 'security-gates']) {
    assert.match(run({}, `relax:\n  - { gate: ${gate}, record: docs/decisions/0099.md }`), /never accepts a relaxation/);
  }
});

test('check-harness command line', () => {
  const root = repo(base());
  const ok = spawnSync('node', [path.join(scripts, 'check-harness.mjs'), '--root', root, '--harness', path.join(root, 'harness'), '--today', '2026-12-27'], { encoding: 'utf8' });
  assert.equal(ok.status, 0);
  assert.match(ok.stdout, /0 problem/);
  const bad = repo(base({ 'harness/tracks/main.md': 'x' }));
  const fail = spawnSync('node', [path.join(scripts, 'check-harness.mjs'), '--root', bad], { encoding: 'utf8' });
  assert.equal(fail.status, 1);
  assert.match(fail.stdout, /1 problem/);
  assert.equal(spawnSync('node', [path.join(scripts, 'check-harness.mjs'), '--wat', 'x']).status, 2);
});

// ---- state files ----

const artifact = 'approved text\n';
function stateRepo({ stages, extra = '', trackName = 'main', files = {} }) {
  return repo(base({
    'out/a.md': artifact,
    'out/b.md': 'review\n',
    'harness/tracks/security-patch.md': fm('name: security-patch\ndescription: d\nworkflow: flow\nskip: [review]'),
    'state/work.md': fm(`work: w\nworkflow: flow\ntrack: ${trackName}\nstarted: 2026-12-01\nstages:\n${stages}\n${extra}`),
    ...files,
  }));
}
const doneWrite = (over = {}) => {
  const f = { id: 'write', status: 'done', author: 'Sam', approved_by: 'Dana', approved_at: '2026-12-02T10:00:00Z', artifact: 'out/a.md', artifact_sha256: sha(artifact), ...over };
  return `  - ${Object.entries(f).filter(([, v]) => v !== null).map(([k, v], i) => `${i ? '    ' : ''}${k}: ${v}`).join('\n')}`;
};
const runState = (root, over = {}) => load('check-harness-state.mjs').then(m => m.check({ files: [path.join(root, 'state/work.md')], root, today: '2026-12-27', ...over }).join('\n'));

test('a complete run passes; an unfinished one passes too', async () => {
  const done = stateRepo({ stages: `${doneWrite()}\n  - id: review\n    status: done\n    author: Sam\n    reviewer: Kim\n    artifact: out/b.md` });
  assert.equal(await runState(done), '');
  assert.equal(await runState(stateRepo({ stages: '  - id: write\n    status: open' })), '');
});

test('gates need an author, a person approver and an approval time', async () => {
  assert.match(await runState(stateRepo({ stages: doneWrite({ author: null }) })), /done with no author/);
  assert.match(await runState(stateRepo({ stages: doneWrite({ approved_by: null }) })), /no approver/);
  assert.match(await runState(stateRepo({ stages: doneWrite({ approved_by: 'claude-bot' }) })), /looks like an assistant/);
  assert.match(await runState(stateRepo({ stages: doneWrite({ approved_by: 'Sam' }) })), /approved by its own author/);
});

test('reviewers are not authors, and done stages have their artifacts', async () => {
  const self = stateRepo({ stages: `${doneWrite()}\n  - id: review\n    status: done\n    author: Sam\n    reviewer: Sam\n    artifact: out/b.md` });
  assert.match(await runState(self), /reviewed by its author/);
  assert.match(await runState(stateRepo({ stages: doneWrite({ artifact: null }) })), /names no artifact/);
  assert.match(await runState(stateRepo({ stages: doneWrite({ artifact: 'out/gone.md' }) })), /artifact out\/gone.md is missing/);
});

test('an artifact edited after approval needs approving again', async () => {
  assert.match(await runState(stateRepo({ stages: doneWrite({ artifact_sha256: sha('older text') }) })), /changed after approval/);
  assert.match(await runState(stateRepo({ stages: doneWrite({ artifact_sha256: null }) })), /records no SHA-256/);
});

test('stages cannot run out of order, be unknown, or be skipped without the track', async () => {
  const order = stateRepo({ stages: '  - id: write\n    status: open\n  - id: review\n    status: done\n    author: Sam\n    artifact: out/b.md' });
  assert.match(await runState(order), /"review" is done but "write" before it is not/);
  assert.match(await runState(stateRepo({ stages: '  - id: ghost\n    status: open' })), /"ghost" is not in the flow workflow/);
  assert.match(await runState(stateRepo({ stages: '  - id: write\n    status: skipped' })), /does not skip it/);
  assert.match(await runState(stateRepo({ stages: '  - id: write\n    status: sleeping' })), /status "sleeping"/);
  const skip = stateRepo({ stages: `${doneWrite()}\n  - id: review\n    status: skipped`, trackName: 'security-patch', extra: '' });
  assert.doesNotMatch(await runState(skip), /does not skip/);
});

test('missing fields, unknown workflow and track, and unreadable files', async () => {
  const root = repo(base({ 'state/work.md': fm('work: w\nworkflow: nope\ntrack: nada\nstarted: 2026-12-01\nstages: []'), 'state/bad.md': 'x', 'state/min.md': fm('work: w') }));
  const { check } = await load('check-harness-state.mjs');
  const out = check({ files: ['state/work.md', 'state/bad.md', 'state/min.md'].map(f => path.join(root, f)), root, today: '2026-12-27' }).join('\n');
  assert.match(out, /workflow "nope" is not in the harness/);
  assert.match(out, /track "nada" is not in the harness/);
  assert.match(out, /bad.md: missing front matter/);
  assert.match(out, /missing "workflow"[\s\S]*missing "stages"/);
});

test('baseline gates passed with no evidence fail', async () => {
  const bad = stateRepo({ stages: '  - id: write\n    status: open', extra: 'baseline:\n  - { gate: full-ci, status: passed }\n  - { gate: vibes, status: passed, evidence: x }' });
  assert.match(await runState(bad), /"full-ci" is passed with no evidence[\s\S]*unknown baseline gate "vibes"/);
  const good = stateRepo({ stages: '  - id: write\n    status: open', extra: 'baseline:\n  - { gate: full-ci, status: passed, evidence: "CI run 12" }' });
  assert.equal(await runState(good), '');
});

test('fast-track changes need severity and impact, and a review inside the window', async () => {
  const fast = (extra, files) => stateRepo({ stages: '  - id: write\n    status: open', trackName: 'security-patch', extra, files });
  assert.match(await runState(fast('')), /needs "severity"[\s\S]*needs "impact"[\s\S]*needs "merged_at"[\s\S]*needs "review_due"/);
  assert.match(await runState(fast('severity: low\nimpact: none\nmerged_at: 2026-12-21\nreview_due: 2026-12-22')), /not allowed for severity "low"/);
  assert.match(await runState(fast('severity: high\nimpact: production\nmerged_at: soon\nreview_due: 2026-12-22')), /must be dates/);
  // Monday 2026-12-21 + 2 working days = Wednesday 2026-12-23
  assert.match(await runState(fast('severity: high\nimpact: production\nmerged_at: 2026-12-21\nreview_due: 2026-12-28\nreview_done_at: 2026-12-22')), /later than the 2-working-day window allows \(2026-12-23\)/);
  assert.equal(await runState(fast('severity: high\nimpact: production\nmerged_at: 2026-12-21\nreview_due: 2026-12-23\nreview_done_at: 2026-12-23')), '');
  assert.equal(await runState(fast('severity: medium\nimpact: none\nmerged_at: 2026-12-24\nreview_due: 2026-12-30'), {}), '');
  assert.match(await runState(fast('severity: medium\nimpact: none\nmerged_at: 2026-12-14\nreview_due: 2026-12-21')), /overdue/);
});

test('an overdue follow-up review blocks the next fast-track change', async () => {
  const { check } = await load('check-harness-state.mjs');
  const root = stateRepo({
    stages: '  - id: write\n    status: open', trackName: 'security-patch',
    extra: 'severity: medium\nimpact: none\nmerged_at: 2026-12-14\nreview_due: 2026-12-21',
    files: { 'state/next.md': fm('work: next\nworkflow: flow\ntrack: security-patch\nstarted: 2026-12-26\nstages:\n  - id: write\n    status: open') },
  });
  const out = check({ files: ['state/work.md', 'state/next.md'].map(f => path.join(root, f)), root, today: '2026-12-27' }).join('\n');
  assert.match(out, /next.md: blocked until the overdue follow-up review of w is done/);
  assert.doesNotMatch(out, /work.md: blocked/);
});

test('check-harness-state command line', () => {
  const root = stateRepo({ stages: '  - id: write\n    status: open' });
  const ok = spawnSync('node', [path.join(scripts, 'check-harness-state.mjs'), '--root', root, '--today', '2026-12-27', path.join(root, 'state/work.md')], { encoding: 'utf8' });
  assert.equal(ok.status, 0);
  const bad = stateRepo({ stages: doneWrite({ author: null }) });
  const fail = spawnSync('node', [path.join(scripts, 'check-harness-state.mjs'), '--root', bad, path.join(bad, 'state/work.md')], { encoding: 'utf8' });
  assert.equal(fail.status, 1);
  assert.equal(spawnSync('node', [path.join(scripts, 'check-harness-state.mjs')]).status, 2);
  assert.equal(spawnSync('node', [path.join(scripts, 'check-harness-state.mjs'), '--root']).status, 2);
});

// ---- the gate report ----

test('the gate report counts runs, failures, real defects and minutes', async () => {
  const { report, toMarkdown } = await load('report-gates.mjs');
  const root = repo({
    'a.md': fm('work: a\nbaseline:\n  - { gate: full-ci, status: passed, minutes: 5 }\n  - { gate: full-ci, status: failed, defect: true, minutes: 9 }\n  - { gate: documentation, status: failed, defect: false }'),
    'b.md': fm('work: b\nbaseline:\n  - { gate: full-ci, status: failed, defect: true }\n  - { gate: vibes, status: passed }'),
    'c.md': 'broken',
    'd.md': fm('work: d'),
  });
  const result = report(['a.md', 'b.md', 'c.md', 'd.md'].map(f => path.join(root, f)));
  const ci = result.rows.find(r => r.gate === 'full-ci');
  assert.deepEqual([ci.runs, ci.failures, ci.defects, ci.minutes], [3, 2, 2, 14]);
  assert.deepEqual(result.rows.map(r => r.gate), [...result.rows.map(r => r.gate)].sort());
  assert.equal(result.problems.length, 2);
  assert.match(toMarkdown(result), /\| full-ci \| 3 \| 2 \| 2 \| 14 \|/);
  assert.equal(toMarkdown(result), toMarkdown(report(['a.md', 'b.md', 'c.md', 'd.md'].map(f => path.join(root, f)))));
});

test('report-gates command line', () => {
  const root = repo({ 'a.md': fm('work: a\nbaseline:\n  - { gate: full-ci, status: passed }') });
  const md = spawnSync('node', [path.join(scripts, 'report-gates.mjs'), path.join(root, 'a.md')], { encoding: 'utf8' });
  assert.equal(md.status, 0);
  assert.match(md.stdout, /# Baseline gate report/);
  const json = spawnSync('node', [path.join(scripts, 'report-gates.mjs'), '--json', path.join(root, 'a.md')], { encoding: 'utf8' });
  assert.equal(JSON.parse(json.stdout).find(r => r.gate === 'full-ci').runs, 1);
  assert.equal(spawnSync('node', [path.join(scripts, 'report-gates.mjs')]).status, 2);
  const bad = repo({ 'x.md': 'broken' });
  assert.equal(spawnSync('node', [path.join(scripts, 'report-gates.mjs'), path.join(bad, 'x.md')]).status, 1);
});
