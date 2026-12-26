const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');

const script = path.resolve(__dirname, '..', 'scripts', 'check-redaction.mjs');
const kinds = async text => (await import(script)).scan(text).map(f => f.kind);
// Built at run time so this file holds no secret-shaped text.
const join = (...p) => p.join('');

test('well-known secret shapes are found', async () => {
  assert.deepEqual(await kinds(join('-----BEGIN RSA ', 'PRIVATE KEY-----')), ['a private key block']);
  assert.deepEqual(await kinds(join('AKIA', 'ABCDEFGHIJKLMNOP')), ['a cloud access key']);
  assert.deepEqual(await kinds(join('ghp', '_', 'a'.repeat(30))), ['a GitHub token']);
  assert.deepEqual(await kinds(join('xox', 'b-', '1234567890-abcdef')), ['a Slack token']);
  assert.deepEqual(await kinds(join('npm', '_', 'a'.repeat(36))), ['an npm token']);
  assert.deepEqual(await kinds(join('ey', 'JhbGciOiJIUzI1NiJ9.', 'eyJzdWIiOiIxMjM0NTY3.', 'abcdefghijklmnop')), ['a JSON web token']);
  assert.deepEqual(await kinds('A'.repeat(64)), ['encoded data']);
});

test('credentials set in text and personal email addresses are found', async () => {
  assert.deepEqual(await kinds('password: hunter2hunter2'), ['a credential set to a value']);
  assert.deepEqual(await kinds(join('"api', '_key": "', 'abcdefgh12345"')), ['a credential set to a value']);
  assert.deepEqual(await kinds('contact sam@company.io today'), ['an email address']);
});

test('placeholders, short values and safe addresses are not flagged', async () => {
  assert.deepEqual(await kinds('password: <your password>'), []);
  assert.deepEqual(await kinds('token: ${TOKEN_FROM_CI}'), []);
  assert.deepEqual(await kinds('secret: redacted'), []);
  assert.deepEqual(await kinds('token: short'), []);
  assert.deepEqual(await kinds('Co-Authored-By: a <noreply@anthropic.com>'), ['an email address']);
  assert.deepEqual(await kinds('a@example.com and 123+b@users.noreply.github.com'), []);
  assert.deepEqual(await kinds('approved_by: Dana'), []);
});

test('the report names the line and kind, never the matched text', async () => {
  const { check } = await import(script);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'redact-'));
  const file = path.join(dir, 's.md');
  const secret = join('ghp', '_', 'z'.repeat(30));
  fs.writeFileSync(file, `fine\ntoken ${secret}\n`);
  const out = check([file, path.join(dir, 'none.md')]).join('\n');
  assert.match(out, /s.md:2: looks like a GitHub token/);
  assert.match(out, /none.md: no such file/);
  assert.doesNotMatch(out, /zzzz/);
});

test('command line', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'redact-'));
  const clean = path.join(dir, 'a.md');
  const dirty = path.join(dir, 'b.md');
  fs.writeFileSync(clean, 'nothing here\n');
  fs.writeFileSync(dirty, 'a@company.io\n');
  assert.equal(spawnSync('node', [script, clean], { encoding: 'utf8' }).status, 0);
  const fail = spawnSync('node', [script, dirty], { encoding: 'utf8' });
  assert.equal(fail.status, 1);
  assert.doesNotMatch(fail.stdout, /company/);
  assert.equal(spawnSync('node', [script]).status, 2);
});
