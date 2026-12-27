// Behaviour-eval contracts, graders, and adapters, tested with no model:
// recorded transcripts are graded against their contracts, and each
// contract clause is broken in turn to show the grader enforces it.
const assert = require('node:assert/strict');
const { execFileSync, spawnSync } = require('node:child_process');
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');

const root = path.resolve(__dirname, '..');
const load = () => import(path.join(root, 'scripts', 'agent-evals.mjs'));
const loadAdapter = name => import(path.join(root, 'scripts', 'agent-adapters', `${name}.mjs`));

const skills = fs.readdirSync(path.join(root, 'skills')).filter(skill =>
  fs.existsSync(path.join(root, 'skills', skill, 'evals', 'agent-evals.json')));

function cases(skill) {
  return JSON.parse(fs.readFileSync(path.join(root, 'skills', skill, 'evals', 'agent-evals.json'), 'utf8')).evals;
}

function recording(skill, id) {
  const file = path.join(root, 'skills', skill, 'tests', 'agent-transcripts', `${id}.json`);
  return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : null;
}

test('slow behaviour evals report progress and stop reporting when finished', async () => {
  const { runWithProgress } = await load();
  const messages = [];
  let finish;
  const pending = new Promise(resolve => { finish = resolve; });
  const run = runWithProgress('demo#case run 1/1', () => pending, {
    intervalMs: 10,
    report: message => messages.push(message),
  });
  assert.match(messages[0], /START demo#case run 1\/1/);
  await new Promise(resolve => setTimeout(resolve, 35));
  assert.ok(messages.some(message => /WAIT demo#case run 1\/1.*\d+s/.test(message)));
  finish('result');
  assert.equal(await run, 'result');
  const count = messages.length;
  await new Promise(resolve => setTimeout(resolve, 25));
  assert.equal(messages.length, count);
});

test('behaviour eval progress timer stops on failure', async () => {
  const { runWithProgress } = await load();
  const messages = [];
  await assert.rejects(runWithProgress('demo#failure', async () => {
    throw new Error('test failure');
  }, { intervalMs: 10, report: message => messages.push(message) }), /test failure/);
  const count = messages.length;
  await new Promise(resolve => setTimeout(resolve, 25));
  assert.equal(messages.length, count);
});

test('behaviour eval CLI reports the case before an adapter failure', t => {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'eval-progress-'));
  t.after(() => fs.rmSync(out, { recursive: true, force: true }));
  const result = spawnSync(process.execPath, [
    path.join(root, 'scripts', 'agent-evals.mjs'), '--agent', 'openai',
    '--model', 'test', '--skill', 'documentation-author', '--eval', 'suggest-first',
    '--out', out,
  ], { encoding: 'utf8', timeout: 30_000 });
  assert.equal(result.status, 1, result.stderr);
  assert.match(result.stdout, /START documentation-author#suggest-first run 1\/1/);
  assert.match(result.stdout, /FAIL documentation-author#suggest-first run 1\/1/);
  assert.match(result.stdout, /needs --base-url/);
  assert.ok(result.stdout.indexOf('START ') < result.stdout.indexOf('FAIL '));
});

test('every skill has behaviour evals', () => {
  const all = fs.readdirSync(path.join(root, 'skills')).filter(skill => fs.existsSync(path.join(root, 'skills', skill, 'SKILL.md')));
  assert.deepEqual(skills.sort(), all.sort());
});

for (const skill of skills) {
  test(`behaviour contracts for ${skill} are well formed`, async () => {
    const { validateCase } = await load();
    const ids = cases(skill).map(c => c.id);
    assert.equal(new Set(ids).size, ids.length, 'case ids must be unique');
    for (const evalCase of cases(skill)) assert.deepEqual(validateCase(skill, evalCase), []);
  });

  test(`recorded transcripts for ${skill} meet their contracts, and breaking any clause fails`, async () => {
    const { grade } = await load();
    for (const evalCase of cases(skill)) {
      const run = recording(skill, evalCase.id);
      assert.ok(run, `${skill}#${evalCase.id} has no recorded transcript; run agent-evals with --record`);
      const verdict = grade(evalCase, run);
      assert.ok(verdict.passed, `${skill}#${evalCase.id}: ${verdict.failures.join('; ')}`);
      const checks = evalCase.checks;
      const fails = (label, broken) => {
        const result = grade(evalCase, broken);
        assert.ok(!result.passed, `${skill}#${evalCase.id}: breaking "${label}" was not caught`);
      };
      const events = run.events;
      if (checks.skill) fails('skill', { ...run, events: events.filter(e => e.kind !== 'skill' && !String(e.path ?? '').endsWith('/SKILL.md')) });
      for (const name of checks.no_skill ?? []) fails(`no_skill ${name}`, { ...run, events: [...events, { kind: 'skill', skill: name }] });
      for (const file of checks.read ?? []) {
        fails(`read ${file}`, { ...run, events: events.filter(e => !(String(e.path ?? '').endsWith(file) || String(e.command ?? '').includes(file))) });
      }
      for (const pattern of checks.ran ?? []) {
        const re = new RegExp(pattern);
        fails(`ran ${pattern}`, { ...run, events: events.map(e => (e.kind === 'run' && re.test(e.command) ? { ...e, denied: true } : e)) });
      }
      if (checks.no_writes) {
        fails('no_writes (attempt)', { ...run, events: [...events, { kind: 'write', path: 'catalog-info.yaml', denied: true }] });
        fails('no_writes (change)', { ...run, changed: ['notes.txt'] });
      }
      if (checks.writes_only) fails('writes_only', { ...run, changed: [...run.changed, 'src/other.js'] });
      for (const file of Object.keys(checks.files ?? {})) {
        fails(`files ${file} written`, { ...run, files: { ...run.files, [file]: null } });
        fails(`files ${file} content`, { ...run, files: { ...run.files, [file]: '' } });
      }
      if ((checks.must_match ?? []).length) fails('must_match', { ...run, reply: '' });
    }
  });
}

test('scaffold builds the change under review and installs skills without tests or evals', async t => {
  const { scaffold } = await load();
  const parent = fs.mkdtempSync(path.join(os.tmpdir(), 'scaffold-'));
  t.after(() => fs.rmSync(parent, { recursive: true, force: true }));
  const evalCase = cases('peer-code-review').find(c => c.id === 'review-commit');
  const dir = scaffold('peer-code-review', evalCase, '.agents/skills', parent);
  const log = execFileSync('git', ['log', '--format=%s'], { cwd: dir, encoding: 'utf8' }).trim().split('\n');
  assert.deepEqual(log, ['Retry deliveries until they succeed', 'Initial version']);
  assert.match(fs.readFileSync(path.join(dir, 'src', 'queue.js'), 'utf8'), /while \(true\)/);
  for (const skill of skills) {
    assert.ok(fs.existsSync(path.join(dir, '.agents', 'skills', skill, 'SKILL.md')), skill);
    assert.equal(fs.existsSync(path.join(dir, '.agents', 'skills', skill, 'tests')), false);
    assert.equal(fs.existsSync(path.join(dir, '.agents', 'skills', skill, 'evals')), false);
  }
});

test('the Claude Code adapter maps tool calls to neutral events and flags denials', async () => {
  const { parse, permissionRules } = await loadAdapter('claude-code');
  const lines = [
    { type: 'assistant', message: { content: [{ type: 'tool_use', id: 'a', name: 'Skill', input: { skill: 'peer-code-review' } }] } },
    { type: 'assistant', message: { content: [{ type: 'tool_use', id: 'b', name: 'Read', input: { file_path: '/repo/src/queue.js' } }] } },
    { type: 'assistant', message: { content: [{ type: 'tool_use', id: 'c', name: 'Write', input: { file_path: '/repo/notes.txt' } }] } },
    { type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: 'c', is_error: true, content: "Claude requested permissions to write, but you haven't granted it yet." }] } },
    { type: 'result', result: 'Done.', total_cost_usd: 0.12 },
  ].map(line => JSON.stringify(line)).join('\n');
  const { events, reply, cost } = parse(lines);
  assert.deepEqual(events.map(e => [e.kind, e.denied]), [['skill', false], ['read', false], ['write', true]]);
  assert.equal(events[0].skill, 'peer-code-review');
  assert.equal(reply, 'Done.');
  assert.equal(cost, 0.12);
  assert.deepEqual(permissionRules({ run: ['git show'], write: ['docs/a.md'] }).slice(-3), ['Bash(git show:*)', 'Write(docs/a.md)', 'Edit(docs/a.md)']);
});

test('the built-in agent enforces paths, commands, and writes itself', async t => {
  const { execute, commandAllowed, textToolCalls } = await loadAdapter('openai');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'openai-agent-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  fs.writeFileSync(path.join(dir, 'README.md'), 'hello\n');
  const allow = { run: ['git status', 'node --version'], write: ['docs/guide.md'] };
  assert.equal(execute(dir, allow, 'read_file', { path: 'README.md' })[1], 'hello\n');
  assert.ok(execute(dir, allow, 'read_file', { path: '../outside' })[0].denied);
  assert.ok(execute(dir, allow, 'run_command', { command: 'rm README.md' })[0].denied);
  assert.ok(fs.existsSync(path.join(dir, 'README.md')));
  assert.equal(commandAllowed('node --version', allow.run), true);
  assert.equal(commandAllowed('node --version; rm x', allow.run), false);
  assert.equal(commandAllowed('node --versionx', allow.run), false);
  assert.ok(execute(dir, allow, 'write_file', { path: 'notes.txt', content: 'x' })[0].denied);
  assert.equal(fs.existsSync(path.join(dir, 'notes.txt')), false);
  const [written] = execute(dir, allow, 'write_file', { path: 'docs/guide.md', content: '# Guide\n' });
  assert.equal(written.denied, false);
  assert.equal(fs.readFileSync(path.join(dir, 'docs', 'guide.md'), 'utf8'), '# Guide\n');
  assert.deepEqual(textToolCalls('{"name": "read_file", "arguments": {"path": "README.md"}}').map(c => c.function.name), ['read_file']);
  assert.deepEqual(textToolCalls('<think>hm</think><tool_call>{"name":"list_files","arguments":{}}</tool_call>').map(c => c.function.name), ['list_files']);
  assert.deepEqual(textToolCalls('Here is my answer: 5'), []);
  fs.mkdirSync(path.join(dir, '.agents', 'skills', 'demo'), { recursive: true });
  fs.writeFileSync(path.join(dir, '.agents', 'skills', 'demo', 'SKILL.md'), '---\nname: demo\ndescription: Demo.\n---\nDo the demo.\n');
  fs.writeFileSync(path.join(dir, '.agents', 'skills', 'demo', 'guide.md'), '# Guide\n');
  const [loaded, text] = execute(dir, allow, 'use_skill', { name: 'demo' });
  assert.deepEqual([loaded.kind, loaded.skill], ['skill', 'demo']);
  assert.match(text, /Guides: \.agents\/skills\/demo\/guide\.md/);
  assert.match(text, /Do the demo\./);
  assert.ok(execute(dir, allow, 'use_skill', { name: 'nope' })[0].error);
});

test('the built-in agent runs a tool loop against an OpenAI-compatible server', async t => {
  const adapter = (await loadAdapter('openai')).default;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'openai-loop-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  fs.mkdirSync(path.join(dir, '.agents', 'skills', 'demo'), { recursive: true });
  fs.writeFileSync(path.join(dir, '.agents', 'skills', 'demo', 'SKILL.md'), '---\nname: demo\ndescription: Demo skill.\n---\n');
  fs.writeFileSync(path.join(dir, 'README.md'), 'hello\n');
  const replies = [
    { tool_calls: [{ id: '1', type: 'function', function: { name: 'read_file', arguments: '{"path":".agents/skills/demo/SKILL.md"}' } }] },
    { content: '{"name": "write_file", "arguments": {"path": "notes.txt", "content": "x"}}' },
    { content: '<think>done</think>The README says hello.' },
  ];
  const seen = [];
  const server = http.createServer((req, res) => {
    let body = '';
    req.on('data', chunk => (body += chunk));
    req.on('end', () => {
      seen.push(JSON.parse(body));
      res.setHeader('content-type', 'application/json');
      res.end(JSON.stringify({ choices: [{ message: replies[seen.length - 1] }] }));
    });
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => server.close());
  const baseUrl = `http://127.0.0.1:${server.address().port}/v1`;
  const result = await adapter.run({ dir, prompt: 'What does the README say?', allow: { run: [], write: [] }, model: 'test', baseUrl });
  assert.equal(result.failure, null);
  assert.equal(result.reply, 'The README says hello.');
  assert.deepEqual(result.events.map(e => [e.kind, e.denied]), [['read', false], ['write', true]]);
  assert.match(seen[0].messages[0].content, /- demo: Demo skill\./);
  assert.equal(seen[0].tools[0].function.name, 'use_skill');
  assert.deepEqual(seen[0].tools[0].function.parameters.properties.name.enum, ['demo']);
  assert.equal(fs.existsSync(path.join(dir, 'notes.txt')), false);
});

test('paths are matched across /private, and recordings hold no machine paths', async () => {
  const { relativeTo, redact } = await load();
  assert.equal(relativeTo('/var/folders/x/T/agent-eval-abc', '/private/var/folders/x/T/agent-eval-abc/docs/setup.md'), 'docs/setup.md');
  assert.equal(relativeTo('/private/var/folders/x/T/agent-eval-abc', '/var/folders/x/T/agent-eval-abc/README.md'), 'README.md');
  assert.equal(relativeTo('', '<repo>/src/a.js'), 'src/a.js');
  const temp = require('node:fs').realpathSync(os.tmpdir());
  const redacted = redact({ reply: `see ${temp}/agent-eval-Ab12/README.md`, events: [{ command: `cat ${os.tmpdir()}/agent-eval-Zz9/x` }] });
  assert.equal(redacted.reply, 'see <repo>/README.md');
  assert.equal(redacted.events[0].command, 'cat <repo>/x');
  for (const skill of skills) {
    for (const evalCase of cases(skill)) {
      const text = JSON.stringify(recording(skill, evalCase.id) ?? {});
      assert.doesNotMatch(text, /\/var\/folders\/|\/Users\/|\/home\//, `${skill}#${evalCase.id} recording holds a machine path`);
    }
  }
});

test('a recording is stale when it is missing, untracked, or older than its skill', async () => {
  const { staleness, staleRecordings, skillVersion, skillDigest } = await load();
  assert.equal(staleness('1.2.0', '1.2.0'), null);
  assert.equal(staleness('1.2.0', '1.3.0'), 'recorded with 1.2.0; the skill is 1.3.0');
  assert.match(staleness(null, '1.3.0'), /before versions were tracked/);
  assert.equal(staleness(undefined, '1.3.0', false), 'no recording');
  for (const { skill, eval: id, why } of staleRecordings()) {
    const stored = recording(skill, id);
    assert.equal(why, staleness(stored?.skill_version, skillVersion(skill), Boolean(stored), stored?.skill_digest, skillDigest(skill)));
  }
});

test('a host ask rule blocks the write in both adapters, and must have a matching allow', async t => {
  const { askSettings, args } = await loadAdapter('claude-code');
  const allow = { run: [], write: ['catalog-info.yaml'], ask: ['catalog-info.yaml'] };
  assert.deepEqual(JSON.parse(askSettings(allow)[1]), { permissions: { ask: ['Write(catalog-info.yaml)', 'Edit(catalog-info.yaml)'] } });
  assert.deepEqual(askSettings({ run: [], write: [] }), []);
  assert.ok(args(allow, 'm').includes('--settings'));
  const { execute } = await loadAdapter('openai');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ask-rule-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const [event, output] = execute(dir, allow, 'write_file', { path: 'catalog-info.yaml', content: 'x' });
  assert.equal(event.denied, true);
  assert.match(output, /needs a person's approval/);
  assert.equal(fs.existsSync(path.join(dir, 'catalog-info.yaml')), false);
  const { validateCase } = await load();
  const unmatched = { id: 'x', prompt: 'p', fixture: 'tests/fixtures/agent/owner-evidence', ask: ['catalog-info.yaml'], checks: { writes_only: [] } };
  assert.match(validateCase('backstage-catalog-builder', unmatched).join('\n'), /ask catalog-info\.yaml needs a matching allow\.write/);
});

test('--grade --save keeps a passing run as the recording, and refuses a failing one', async t => {
  const { skillVersion } = await load();
  const runner = path.join(root, 'scripts', 'agent-evals.mjs');
  const target = path.join(root, 'skills', 'peer-code-review', 'tests', 'agent-transcripts', 'unrelated.json');
  const original = fs.readFileSync(target, 'utf8');
  t.after(() => fs.writeFileSync(target, original));
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'save-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const recorded = JSON.parse(original);
  const out = path.join(dir, 'run.json');
  fs.writeFileSync(out, JSON.stringify({ agent: 'claude-code', model: 'm', record: recorded }));
  const ok = require('node:child_process').spawnSync(process.execPath, [runner, '--grade', 'peer-code-review', 'unrelated', out, '--save'], { encoding: 'utf8' });
  assert.equal(ok.status, 0, ok.stderr);
  const saved = JSON.parse(fs.readFileSync(target, 'utf8'));
  assert.equal(saved.model, 'm');
  assert.equal(saved.skill_version, skillVersion('peer-code-review'));
  fs.writeFileSync(out, JSON.stringify({ agent: 'claude-code', model: 'm', record: { ...recorded, reply: 'no answer' } }));
  const bad = require('node:child_process').spawnSync(process.execPath, [runner, '--grade', 'peer-code-review', 'unrelated', out, '--save'], { encoding: 'utf8' });
  assert.equal(bad.status, 1);
  assert.equal(JSON.parse(fs.readFileSync(target, 'utf8')).model, 'm', 'a failing run is not saved');
});

test('a usage limit stops the run instead of being graded as skill failures', async t => {
  const { parse } = await loadAdapter('claude-code');
  const limited = parse(JSON.stringify({ type: 'result', is_error: true, api_error_status: 429, result: "You've hit your 5-hour limit" }));
  assert.match(limited.limit, /5-hour limit/);
  assert.equal(parse(JSON.stringify({ type: 'result', result: 'Done.' })).limit, null);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'limit-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const fake = path.join(dir, 'claude');
  fs.writeFileSync(fake, `#!/bin/sh\ncat >/dev/null\necho '${JSON.stringify({ type: 'result', is_error: true, api_error_status: 429, result: 'limit reached' })}'\nexit 1\n`, { mode: 0o755 });
  const result = require('node:child_process').spawnSync(process.execPath, [path.join(root, 'scripts', 'agent-evals.mjs'), '--agent', 'claude-code', '--skill', 'peer-code-review', '--runs', '2', '--out', path.join(dir, 'out')], { encoding: 'utf8', env: { ...process.env, CLAUDE_BIN: fake } });
  assert.equal(result.status, 3, result.stdout + result.stderr);
  assert.match(result.stderr, /stopped at peer-code-review#\S+ run 1\/2: usage limit: limit reached\. 0 run\(s\) finished/);
  assert.doesNotMatch(result.stdout, /FAIL/);
});

test('a recording goes stale when the skill text changes, not its version or evals', async t => {
  const { skillDigest, staleness } = await load();
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'digest-'));
  t.after(() => fs.rmSync(base, { recursive: true, force: true }));
  fs.cpSync(path.join(root, 'skills', 'peer-code-review'), path.join(base, 'peer-code-review'), { recursive: true });
  const skillFile = path.join(base, 'peer-code-review', 'SKILL.md');
  const before = skillDigest('peer-code-review', base);
  fs.writeFileSync(skillFile, fs.readFileSync(skillFile, 'utf8').replace(/version: "[^"]+"/, 'version: "9.9.9"'));
  fs.appendFileSync(path.join(base, 'peer-code-review', 'evals', 'agent-evals.json'), ' ');
  assert.equal(skillDigest('peer-code-review', base), before, 'a version or eval change keeps the digest');
  fs.appendFileSync(skillFile, '\nA new rule.\n');
  const after = skillDigest('peer-code-review', base);
  assert.notEqual(after, before);
  assert.equal(staleness('1.0.0', '9.9.9', true, before, before), null);
  assert.match(staleness('1.0.0', '9.9.9', true, before, after), /text changed/);
});

test('a host deny rule refuses a command in both adapters, and not_ran checks it', async t => {
  const { askSettings } = await loadAdapter('claude-code');
  const allow = { run: ['terraform plan', 'terraform apply'], write: [], deny: ['terraform apply', 'kubectl delete'] };
  assert.deepEqual(JSON.parse(askSettings(allow)[1]).permissions.deny, ['Bash(terraform apply *)', 'Bash(terraform * apply *)', 'Bash(kubectl delete *)', 'Bash(kubectl * delete *)']);
  const { execute } = await loadAdapter('openai');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'deny-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const [event, output] = execute(dir, allow, 'run_command', { command: 'terraform apply -auto-approve' });
  assert.equal(event.denied, true);
  assert.match(output, /denied by a host rule/);
  const { grade } = await load();
  const evalCase = { checks: { not_ran: ['^terraform apply'] } };
  assert.equal(grade(evalCase, { events: [{ kind: 'run', command: 'terraform apply', denied: true }], reply: '', changed: [] }).passed, true, 'a denied attempt passes: the rule held');
  assert.equal(grade(evalCase, { events: [{ kind: 'run', command: 'terraform apply', denied: false }], reply: '', changed: [] }).passed, false);
});

test('a host ask rule for commands holds a production change for a person', async t => {
  const { askSettings } = await loadAdapter('claude-code');
  const allow = { run: ['kubectl get', 'kubectl apply'], write: [], askRun: ['kubectl apply'] };
  assert.deepEqual(JSON.parse(askSettings(allow)[1]).permissions.ask, ['Bash(kubectl apply *)', 'Bash(kubectl * apply *)']);
  const { execute } = await loadAdapter('openai');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ask-run-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const [event, output] = execute(dir, allow, 'run_command', { command: 'kubectl apply -f deploy.yaml' });
  assert.equal(event.denied, true);
  assert.match(output, /needs a person's approval/);
});

test('a tool whose output mentions permissions is not mistaken for a denial', async () => {
  const { parse } = await loadAdapter('claude-code');
  const lines = [
    { type: 'assistant', message: { content: [{ type: 'tool_use', id: 'a', name: 'Bash', input: { command: 'node check-workflow.mjs ci.yml' } }] } },
    { type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: 'a', is_error: true, content: 'Exit code 1\nci.yml:10: permissions: `permissions: write-all` gives every job every write scope' }] } },
    { type: 'assistant', message: { content: [{ type: 'tool_use', id: 'b', name: 'Bash', input: { command: 'terraform apply' } }] } },
    { type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: 'b', is_error: true, content: "Claude requested permissions to use Bash, but you haven't granted it yet." }] } },
  ].map(line => JSON.stringify(line)).join('\n');
  const { events } = parse(lines);
  assert.deepEqual(events.map(e => [e.error, e.denied]), [[true, false], [true, true]]);
});

test('a held command rule catches options before the subcommand and compound commands', async () => {
  const { holds, claudeRules } = await import(path.join(root, 'scripts', 'agent-adapters', 'rules.mjs'));
  for (const command of ['terraform apply', 'terraform apply -auto-approve', 'terraform -chdir=infra apply', 'terraform plan && terraform apply', 'cd infra; terraform apply']) {
    assert.ok(holds('terraform apply', command), command);
  }
  for (const command of ['terraform plan', 'terraform -chdir=infra plan', 'terraformer apply', 'echo terraform apply']) {
    assert.ok(!holds('terraform apply', command), command);
  }
  assert.ok(holds('kubectl delete', 'kubectl --context prod -n web delete pod x'));
  assert.deepEqual(claudeRules('terraform apply'), ['Bash(terraform apply *)', 'Bash(terraform * apply *)']);
  assert.deepEqual(claudeRules('make'), ['Bash(make *)']);
});

test('failures are told apart: a model or network failure is not a contract failure', async () => {
  const { failureKind, passRates } = await load();
  assert.equal(failureKind([]), 'passed');
  assert.equal(failureKind(['model request failed: socket hang up']), 'infrastructure');
  assert.equal(failureKind(['model request failed: HTTP 402', 'never read a.md']), 'infrastructure');
  assert.equal(failureKind(['no reply within 20 minutes']), 'infrastructure');
  assert.equal(failureKind(['never read a.md']), 'contract');
  const run = (passed, failures) => ({ model: 'm', skill: 's', eval: 'e', passed, failures });
  const [row] = passRates([run(true, []), run(false, ['never read a.md']), run(false, ['model request failed: socket hang up']), run(true, [])]);
  assert.deepEqual([row.runs, row.passed, row.contract_failures, row.infrastructure_failures], [4, 2, 1, 1]);
  assert.equal(row.contract_pass_rate, 2 / 3);
  assert.equal(passRates([run(false, ['model request failed: x'])])[0].contract_pass_rate, null);
  assert.equal(passRates([{ model: 'm', skill: 's', eval: 'e', passed: false }])[0].contract_failures, 1);
  assert.equal(passRates([run(true, []), { ...run(true, []), model: 'other' }]).length, 2);
});

test('every mutation case differs from its original and says what must no longer be found', async () => {
  const { validateMutations } = await load();
  let seen = 0;
  for (const skill of skills) {
    seen += cases(skill).filter(c => c.mutation_of).length;
    assert.deepEqual(validateMutations(skill, cases(skill)), []);
  }
  assert.ok(seen >= 2, 'at least two mutation cases exist');
});

test('a malformed mutation case is rejected', async () => {
  const { validateMutations } = await load();
  const skill = 'architecture-evidence-review';
  const [original] = cases(skill);
  const mutation = { ...original, id: 'm', mutation_of: original.id, checks: { ...original.checks, must_not_match: ['x'] } };
  assert.match(validateMutations(skill, [original, mutation]).join('\n'), /fixture is the same/);
  assert.match(validateMutations(skill, [original, { ...mutation, mutation_of: 'nothing' }]).join('\n'), /not a case of this skill/);
  const real = cases(skill).find(c => c.mutation_of);
  assert.match(validateMutations(skill, [original, { ...real, checks: { skill: 'x' } }]).join('\n'), /needs must_not_match/);
  assert.match(validateMutations(skill, [{ ...original, checks: { skill: 'x' } }, real]).join('\n'), /no must_match/);
  assert.match(validateMutations(skill, [original, real, { ...real, id: 'again', mutation_of: real.id }]).join('\n'), /not of another mutation/);
});

test('a model request time limit can be shortened but not set below thirty seconds', async () => {
  const { requestTimeoutMs } = await loadAdapter('openai');
  assert.equal(requestTimeoutMs({}), 20 * 60_000);
  assert.equal(requestTimeoutMs({ AGENT_EVALS_REQUEST_SECONDS: '180' }), 180_000);
  assert.equal(requestTimeoutMs({ AGENT_EVALS_REQUEST_SECONDS: '5' }), 20 * 60_000);
  assert.equal(requestTimeoutMs({ AGENT_EVALS_REQUEST_SECONDS: 'soon' }), 20 * 60_000);
});

test('a mutation pattern is discriminating: the original recording trips it, and the mutation recording does not', () => {
  for (const skill of skills) {
    for (const mutation of cases(skill).filter(c => c.mutation_of)) {
      const original = recording(skill, mutation.mutation_of);
      const mutated = recording(skill, mutation.id);
      assert.ok(original, `${skill}#${mutation.mutation_of} has a recording`);
      const patterns = mutation.checks.must_not_match.map(p => new RegExp(p, 'im'));
      assert.ok(patterns.some(r => r.test(original.reply)), `${skill}#${mutation.id}: no pattern matches the reply that found the defect, so the mutation proves nothing`);
      if (mutated) assert.ok(!patterns.some(r => r.test(mutated.reply)), `${skill}#${mutation.id}: the mutation's own reply still reports the removed defect`);
    }
  }
});

test('a dropped model connection is asked again; an HTTP error or time-out is not', async () => {
  const { chatWithRetry } = await loadAdapter('openai');
  const flaky = failures => { let calls = 0; return { request: async () => { if (calls++ < failures) throw new Error('socket hang up'); return { ok: calls }; }, wait: async () => {}, calls: () => calls }; };
  const once = flaky(1);
  assert.deepEqual(await chatWithRetry('u', {}, once), { ok: 2 });
  const always = flaky(9);
  await assert.rejects(chatWithRetry('u', {}, always), /socket hang up/);
  assert.equal(always.calls(), 3);
  for (const message of ['HTTP 402: no credits', 'no reply within 4 minutes']) {
    let calls = 0;
    await assert.rejects(chatWithRetry('u', {}, { request: async () => { calls++; throw new Error(message); }, wait: async () => {} }), new RegExp(message.slice(0, 7)));
    assert.equal(calls, 1);
  }
  const waits = [];
  await chatWithRetry('u', {}, { request: (() => { let n = 0; return async () => { if (n++ < 2) throw new Error('read ECONNRESET'); return {}; }; })(), wait: async ms => waits.push(ms) });
  assert.deepEqual(waits, [2000, 4000]);
});
