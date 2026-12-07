# Plan: CSV export limits

Specification: AC-2 says an export of more than 50,000 rows answers 413
with the message "Narrow the filter to 50,000 rows or fewer".

| Task | Files | Reference | Check | Size | Depends on |
| --- | --- | --- | --- | --- | --- |
| 1. Count rows with the export filter | `src/query.js` | `countRows` in `src/query.js` | `npm test` (AC-2) | S | |
| 2. Reject exports over 50,000 rows with 413 | `src/routes.js`, `test/routes.test.js` | `report` in `src/routes.js`, which counts before fetching | `npm test`: `test/routes.test.js` (AC-2) | S | 1 |

Rollback: each task is one commit; revert it.
