const express = require('express');
const { countRows, fetchRows } = require('./query');

const router = express.Router();

router.get('/report', async (req, res) => {
  const total = await countRows(req.query);
  if (total === 0) return res.status(204).end();
  res.json(await fetchRows(req.query));
});

module.exports = router;
