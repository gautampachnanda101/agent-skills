# Plan: CSV export

| Task | Files | Reference | Check | Size | Depends on |
| --- | --- | --- | --- | --- | --- |
| 1. Count rows before export | `src/query.js` | `src/query.js` `countRows` | `npm test`: `test/query.test.js` (AC-2) | S | |
| 2. Reject exports over 50,000 rows with 413 | `src/routes.js` | `src/routes.js` `GET /report` | `npm test`: `test/routes.test.js` (AC-2) | S | 1 |

Rollback: each task is one commit; revert it.
