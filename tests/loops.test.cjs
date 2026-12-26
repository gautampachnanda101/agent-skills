const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');

const script = path.resolve(__dirname, '..', 'scripts', 'check-loop.mjs');
const fm = text => `---\n${text}\n---\nbody\n`;

function run(log, { track = 'feature', limits = '' } = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'loop-'));
  fs.mkdirSync(path.join(root, 'harness/tracks'), { recursive: true });
  fs.mkdirSync(path.join(root, 'harness/loops'), { recursive: true });
  fs.writeFileSync(path.join(root, 'harness/tracks', `${track}.md`), fm(`name: ${track}\ndescription: d\nworkflow: flow${limits}`));
  fs.writeFileSync(path.join(root, 'harness/loops/fix.md'), fm('name: fix\nrounds: 3'));
  fs.writeFileSync(path.join(root, 'harness/loops/review.md'), fm('name: review\nrounds: 2'));
  const lines = log.map(e => `  - { ${Object.entries(e).map(([k, v]) => `${k}: ${JSON.stringify(v)}`).join(', ')} }`).join('\n');
  fs.writeFileSync(path.join(root, 'state.md'), fm(`work: w\ntrack: ${track}\nlog:\n${lines}`));
  return import(script).then(m => ({ out: m.check({ files: [path.join(root, 'state.md')], root }).join('\n'), root }));
}
const fix = (round, result, failure) => ({ loop: 'fix', stage: 'implement', round, result, ...(failure ? { failure } : {}) });
const esc = loop => ({ loop, stage: loop === 'fix' ? 'implement' : 'review', result: 'escalated' });

test('a fix loop that passes inside its limit is clean', async () => {
  assert.equal((await run([fix(1, 'failed', 'a'), fix(2, 'failed', 'b'), fix(3, 'passed')])).out, '');
  assert.equal((await run([])).out, '');
});

test('rounds are numbered in order and may not pass the limit', async () => {
  assert.match((await run([fix(1, 'failed', 'a'), fix(3, 'passed')])).out, /round 3 is out of order \(expected 2\)/);
  const over = (await run([fix(1, 'failed', 'a'), fix(2, 'failed', 'b'), fix(3, 'failed', 'c'), fix(4, 'passed')])).out;
  assert.match(over, /4 rounds ran, past the limit of 3/);
  assert.match((await run([fix(1, 'failed', 'a'), fix(2, 'passed')], { limits: '\nloops:\n  fix: { rounds: 1 }' })).out, /2 rounds ran, past the limit of 1/);
});

test('the same failure twice in a row must escalate', async () => {
  assert.match((await run([fix(1, 'failed', 'same'), fix(2, 'failed', 'same'), fix(3, 'passed')])).out, /same failure came twice in a row/);
  assert.equal((await run([fix(1, 'failed', 'same'), fix(2, 'failed', 'same'), esc('fix')])).out, '');
});

test('reaching the limit still failing must escalate or be stopped', async () => {
  const rounds = [fix(1, 'failed', 'a'), fix(2, 'failed', 'b'), fix(3, 'failed', 'c')];
  assert.match((await run(rounds)).out, /limit of 3 rounds was reached without a result/);
  assert.equal((await run([...rounds, esc('fix')])).out, '');
});

test('a stop must come from a person and end the loop', async () => {
  const stop = by => ({ loop: 'fix', stage: 'implement', result: 'stopped', ...(by ? { by } : {}) });
  assert.equal((await run([fix(1, 'failed', 'a'), stop('Dana')])).out, '');
  assert.match((await run([fix(1, 'failed', 'a'), stop()])).out, /names no person/);
  assert.match((await run([fix(1, 'failed', 'a'), stop('claude')])).out, /looks like an assistant/);
  assert.match((await run([fix(1, 'failed', 'a'), stop('Dana'), fix(2, 'passed')])).out, /kept going after it was stopped/);
});

test('review loop: reviewer is not the author and disputes escalate', async () => {
  const r = (round, result, extra = {}) => ({ loop: 'review', stage: 'review', round, author: 'Sam', reviewer: 'Kim', result, ...extra });
  assert.equal((await run([r(1, 'revised'), r(2, 'accepted')])).out, '');
  assert.match((await run([{ ...r(1, 'accepted'), reviewer: 'Sam' }])).out, /reviewed by its author/);
  assert.match((await run([r(1, 'disagreed', { finding: 'F1' }), r(2, 'disagreed', { finding: 'F1' })])).out, /finding F1 was disputed 2 times/);
  assert.equal((await run([r(1, 'disagreed', { finding: 'F1' }), r(2, 'disagreed', { finding: 'F1' }), esc('review')])).out, '');
  assert.match((await run([r(1, 'revised'), r(2, 'revised')])).out, /limit of 2 rounds was reached/);
});

test('lifecycle entries link to their origin, and scheduled checks are read-only and run once', async () => {
  assert.match((await run([{ loop: 'lifecycle', stage: 'feedback', result: 'open' }])).out, /no "origin" link/);
  assert.equal((await run([{ loop: 'lifecycle', stage: 'feedback', result: 'open', origin: 'work/export-csv' }])).out, '');
  const s = (round, extra = {}) => ({ loop: 'scheduled', stage: 'deps', round, result: 'reported', ...extra });
  assert.equal((await run([s(1)])).out, '');
  assert.match((await run([s(1), s(2)])).out, /once per run, not 2 times/);
  assert.match((await run([s(1, { wrote: ['a.md'] })])).out, /read-only but wrote a.md/);
});

test('unknown loops, unreadable files and the command line', async () => {
  assert.match((await run([{ loop: 'wander', stage: 'x', result: 'y' }])).out, /unknown loop "wander"/);
  const { root } = await run([fix(1, 'passed')]);
  fs.writeFileSync(path.join(root, 'bad.md'), 'nothing');
  const { check } = await import(script);
  assert.match(check({ files: [path.join(root, 'bad.md')], root }).join('\n'), /missing front matter/);
  const ok = spawnSync('node', [script, '--root', root, path.join(root, 'state.md')], { encoding: 'utf8' });
  assert.equal(ok.status, 0);
  assert.match(ok.stdout, /Loops: 0 problem/);
  const bad = (await run([fix(1, 'failed', 'a'), fix(2, 'failed', 'a')])).root;
  const fail = spawnSync('node', [script, '--root', bad, path.join(bad, 'state.md')], { encoding: 'utf8' });
  assert.equal(fail.status, 1);
  assert.equal(spawnSync('node', [script]).status, 2);
  assert.equal(spawnSync('node', [script, '--root']).status, 2);
  assert.equal(spawnSync('node', [script, path.join(root, 'missing.md')]).status, 2);
});
