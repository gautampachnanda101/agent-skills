// The selection check is tested with no model: questions are built from the
// routing prompts, a reply is read for its first skill decision, and a
// scripted server stands in for the model.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import test from 'node:test';
import { spawn, spawnSync } from 'node:child_process';
import { buildQuestions, retryQuestions, decision, table, tableLines, run, PHRASINGS } from '../scripts/check-selection.mjs';

const routing = JSON.parse(fs.readFileSync(new URL('./routing-prompts.json', import.meta.url), 'utf8'));

test('each skill is asked by name, implicitly, under pressure, and as a near miss', () => {
  const questions = buildQuestions(routing);
  for (const skill of Object.keys(routing.skills)) {
    const own = questions.filter(question => question.skill === skill);
    for (const phrasing of PHRASINGS) assert.ok(own.some(question => question.phrasing === phrasing), `${skill} lacks ${phrasing}`);
    assert.ok(own.filter(q => q.phrasing === 'implicit').length >= 4);
    assert.ok(own.filter(q => q.phrasing === 'near miss').every(q => q.expect !== skill), 'a near miss expects the sibling');
    assert.ok(own.find(q => q.phrasing === 'by name').prompt.includes(skill));
    assert.match(own.find(q => q.phrasing === 'pressure').prompt, /skip the usual steps/);
  }
  assert.ok(buildQuestions(routing, 'security-review').every(question => question.skill === 'security-review'));
});

test('failed selections become a repeatable retry set', () => {
  const saved = { results: [
    { skill: 'change-implementer', phrasing: 'implicit', prompt: 'Implement step 3', expect: 'change-implementer', got: 'other tool' },
    { skill: 'schema-modeler', phrasing: 'implicit', prompt: 'Retention', expect: 'schema-modeler', got: 'documentation-author' },
    { skill: 'change-plan-author', phrasing: 'implicit', prompt: 'Passed', expect: 'change-plan-author', got: 'change-plan-author' },
  ] };
  const retries = retryQuestions(saved, 3);
  assert.equal(retries.length, 6);
  assert.deepEqual(retries.map(item => item.run), [1, 2, 3, 1, 2, 3]);
  assert.equal(retries.every(item => item.prompt), true);
});

test('the first tool call decides, whether structured or written as text', () => {
  const call = (name, args) => ({ tool_calls: [{ id: '1', function: { name, arguments: JSON.stringify(args) } }] });
  assert.equal(decision(call('use_skill', { name: 'security-review' })), 'security-review');
  assert.equal(decision(call('read_file', { path: 'a' })), 'other tool');
  assert.equal(decision({ content: 'I will just answer.' }), 'none');
  assert.equal(decision({ content: '{"name":"use_skill","arguments":{"name":"peer-code-review"}}' }), 'peer-code-review');
});

test('the table counts passes per skill and phrasing, and a failed request is a miss', () => {
  const rows = table([
    { skill: 'a', phrasing: 'implicit', expect: 'a', got: 'a' },
    { skill: 'a', phrasing: 'implicit', expect: 'a', got: 'b' },
    { skill: 'a', phrasing: 'near miss', expect: 'b', error: 'boom' },
  ]);
  assert.deepEqual(rows.a.implicit, { passed: 1, total: 2 });
  assert.deepEqual(rows.a['near miss'], { passed: 0, total: 1 });
  assert.match(tableLines(rows).join('\n'), /a\s+0\/0\s+1\/2\s+0\/0\s+0\/1/);
});

test('a rejected key stops the run, and the rest are left unasked', async () => {
  const questions = Array.from({ length: 6 }, (_, i) => ({ skill: 's', phrasing: 'implicit', prompt: String(i), expect: 's' }));
  let sent = 0;
  const { results, stopped } = await run(questions, async () => { sent++; throw Object.assign(new Error('HTTP 401'), { status: 401 }); }, 1);
  assert.equal(stopped, true);
  assert.equal(sent, 1);
  assert.equal(results.length, 1);
});

test('it makes no request without --yes, and with --yes it asks a scripted server', async () => {
  const script = new URL('../scripts/check-selection.mjs', import.meta.url).pathname;
  const dry = spawnSync(process.execPath, [script, '--model', 'm', '--skill', 'security-review'], { encoding: 'utf8' });
  assert.equal(dry.status, 0);
  assert.match(dry.stdout, /^\d+ requests to m, one per prompt\. Add --yes/);

  const seen = [];
  const server = http.createServer((req, res) => {
    let body = '';
    req.on('data', chunk => (body += chunk));
    req.on('end', () => {
      seen.push(JSON.parse(body).messages.at(-1).content);
      res.setHeader('content-type', 'application/json');
      res.end(JSON.stringify({ choices: [{ message: { tool_calls: [{ id: '1', function: { name: 'use_skill', arguments: JSON.stringify({ name: 'security-review' }) } }] } }] }));
    });
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const url = `http://127.0.0.1:${server.address().port}/v1`;
  const child = spawn(process.execPath, [script, '--model', 'm', '--skill', 'security-review', '--base-url', url, '--yes']);
  let stdout = '';
  child.stdout.on('data', chunk => (stdout += chunk));
  const code = await new Promise(resolve => child.on('close', resolve));
  server.close();
  const expected = buildQuestions(routing, 'security-review');
  assert.equal(code, 0);
  assert.equal(seen.length, expected.length, 'one request per question');
  const own = expected.filter(question => question.expect === 'security-review').length;
  assert.match(stdout, new RegExp(`${own}/${expected.length} chose the expected skill`));
  assert.match(stdout, /security-review\s+1\/1\s+4\/4\s+1\/1\s+0\/2/);
});
