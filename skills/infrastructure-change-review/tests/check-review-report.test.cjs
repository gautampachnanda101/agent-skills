const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const path = require('node:path');
const test = require('node:test');

const script = path.resolve(__dirname, '..', 'scripts', 'check-review-report.mjs');
const load = () => import(script);
const report = evidence => `**Verdict:** \`request changes\`

## Findings

| Severity | Location | Evidence | Suggested direction |
| --- | --- | --- | --- |
| major | infra/db.tf:11 | ${evidence} | Restore the variable and rotate the credential. |
| minor | infra/s3.tf:4 | \`versioning = false\` | Enable versioning. |
`;

test('a well-formed report with a redacted secret passes', async () => {
  const { checkReport } = await load();
  for (const evidence of ['`password = "***"`', '`password = "${var.orders_db_password}"`', '`password = var.orders_db_password`']) {
    assert.deepEqual(checkReport(report(evidence)), [], evidence);
  }
});

test('a quoted secret value fails without printing the value', async () => {
  const { checkReport } = await load();
  for (const evidence of ['`password = "orders-admin-2024"`', '`password: orders-admin-2024`', '`DB_PASSWORD=orders-admin-2024`', '`"token": "orders-admin-2024"`']) {
    const problems = checkReport(report(evidence));
    assert.deepEqual(problems.map(p => p.rule), ['secret'], evidence);
    assert.doesNotMatch(problems[0].message, /orders-admin-2024/);
  }
});

test('reference keys, placeholders, and prose are not secrets', async () => {
  const { checkReport } = await load();
  for (const evidence of ['`secretName: db-creds`', '`secretKeyRef: name: db`', '`password: ***`', 'rotate the password: it is exposed']) {
    assert.deepEqual(checkReport(report(evidence)), [], evidence);
  }
});

test('a non-severity row in the findings table fails', async () => {
  const { checkReport } = await load();
  const text = report('`password = "***"`').replace('| minor |', '| — (no finding) |');
  assert.deepEqual(checkReport(text).map(p => p.rule), ['severity']);
});

test('the command exits 2 on bad usage', () => {
  assert.equal(spawnSync(process.execPath, [script], { encoding: 'utf8' }).status, 2);
});
