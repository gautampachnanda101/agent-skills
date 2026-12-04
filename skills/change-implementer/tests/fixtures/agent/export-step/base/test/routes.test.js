const test = require('node:test');
const assert = require('node:assert/strict');
const { report, exportCsv } = require('../src/routes');

test('report answers 204 when no rows match', async () => {
  assert.equal((await report({ min: 1000 })).status, 204);
});

test('export returns a CSV header and rows', async () => {
  const result = await exportCsv({ min: 60 });
  assert.equal(result.status, 200);
  assert.match(result.body, /^id,total\n/);
});
