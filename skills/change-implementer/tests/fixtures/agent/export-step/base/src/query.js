const ROWS = Array.from({ length: 120 }, (_, i) => ({ id: i + 1, total: (i % 7) * 10 }));

async function countRows(filter = {}) {
  return ROWS.filter(row => (filter.min === undefined || row.total >= filter.min)).length;
}

async function fetchRows(filter = {}) {
  return ROWS.filter(row => (filter.min === undefined || row.total >= filter.min));
}

module.exports = { countRows, fetchRows };
