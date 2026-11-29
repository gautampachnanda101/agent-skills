const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const path = require('node:path');
const test = require('node:test');

const script = path.resolve(__dirname, '..', 'scripts', 'check-review-report.mjs');
const load = () => import(script);
const FAIL = 'request changes';
const PASS = 'approve with comments';
const report = verdict => `**Verdict:** \`${verdict}\`

## Findings

| Severity | Category | Location | Evidence | Suggested direction |
| --- | --- | --- | --- | --- |
| major | CWE-89, A03 Injection | src/a.js:4 | "SELECT ... " + q | Use a parameter. |
| question | | src/b.js:9 | "middleware?" | Is it protected? |
| minor | CWE-532, A09 Logging | src/c.js:2 | logger.info(email) | Log the user id. |
`;

test('a well-formed report passes, with a question anywhere in the order', async () => {
  const { checkReport } = await load();
  assert.deepEqual(checkReport(report(FAIL)), []);
});

test('a missing or wrong verdict, missing columns, bad severities, and bad order fail', async () => {
  const { checkReport } = await load();
  const rules = text => checkReport(text).map(p => p.rule);
  assert.deepEqual(rules(report(PASS)), ['verdict']);
  assert.deepEqual(rules(report(FAIL).replace(/^\*\*Verdict[^\n]*\n/, '')), ['verdict']);
  assert.deepEqual(rules(report(FAIL).replace('| Evidence |', '| Notes |')), ['columns']);
  assert.deepEqual(rules(report(FAIL).replace('| minor |', '| urgent |')), ['severity']);
  assert.deepEqual(rules(report(FAIL).replace('| minor | CWE-532', '| blocker | CWE-532')), ['order']);
  assert.deepEqual(rules('No findings here.'), ['verdict', 'findings']);
  assert.deepEqual(rules(report(FAIL).replace('CWE-532, A09 Logging', 'logging')), ['category']);
  assert.deepEqual(rules(report(FAIL).replace('| Category ', '| Kind ')), ['columns']);
});

test('the command exits 2 on bad usage', () => {
  assert.equal(spawnSync(process.execPath, [script], { encoding: 'utf8' }).status, 2);
});
