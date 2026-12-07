const query = require('./query');

// GET /report: 204 when there is nothing to report, else the rows as JSON.
async function report(filter, deps = query) {
  const total = await deps.countRows(filter);
  if (total === 0) return { status: 204 };
  return { status: 200, body: await deps.fetchRows(filter) };
}

// GET /export: the rows as CSV.
async function exportCsv(filter, deps = query) {
  const rows = await deps.fetchRows(filter);
  const body = ['id,total', ...rows.map(row => `${row.id},${row.total}`)].join('\n');
  return { status: 200, body };
}

module.exports = { report, exportCsv };
