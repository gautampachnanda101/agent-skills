# CSV export for reports

## Problem

Analysts copy report tables into spreadsheets by hand.

## Users

Analysts and admins may export reports. All other signed-in users receive 403.
Unauthenticated users receive 401.

## Scope

The export endpoint is `GET /api/reports/export?from=<date>&to=<date>`. It
returns one CSV file of the daily usage rows from `from` to `to`. Any other
query parameter, such as `team` or `page`, is ignored.

## Non-goals

- Scheduled or emailed exports
- Other export formats
- A `team` filter or paging

## Requirements

- R-1: A request with no session receives 401. A signed-in user without the
  analyst or admin role receives 403. Both responses have an empty body. These
  checks run before every other check, so a caller who fails one receives 401
  or 403 whatever the query string contains.
- R-2: `from` and `to` are both required and use UTC `YYYY-MM-DD`. Both dates
  are inclusive. A missing parameter, a value that is not a real calendar date
  in that format, a repeated `from` or `to`, or a `from` after `to` returns 400
  with `{"error":"invalid_filter"}`. Validation runs before the row count.
- R-3: A successful response is 200 with `Content-Type: text/csv; charset=utf-8`
  and a `Content-Disposition: attachment; filename="report.csv"` header. The
  first line is `date,team,active_users,sessions,avg_session_minutes`. Each
  following record is one row dated from `from` to `to`, ordered by `date`
  ascending, then `team` in UTF-8 byte order, so `B` sorts before `a`. Rows
  that tie on both keys may appear in any order. `active_users` and
  `sessions` are written as integers with no separators. `avg_session_minutes`
  is a number. It is written with exactly one decimal place, rounded half up,
  with `.` as the decimal point, so 4 is written `4.0` and 4.25 is written
  `4.3`. A cell of
  any column that contains a comma, a double quote, CR, or LF is wrapped in
  double quotes, and each double quote inside it is doubled. Every record ends
  with LF. A range with no matching rows returns 200 with the header line only.
- R-4: More than 10,000 matching rows returns 413 with
  `{"error":"too_many_rows"}`. Exactly 10,000 rows returns the file.
- R-5: "No file" means the response has no `Content-Disposition` header and no
  CSV body. Every non-200 response is "no file". A non-200 response that has a
  body uses `Content-Type: application/json`.

## Acceptance criteria

- AC-1 (R-1): Given a signed-in user with neither role, when they call the
  endpoint with `from=2025-03-01&to=2025-03-31`, then the response is 403 with
  an empty body.
- AC-2 (R-1): Given no session, when the user calls the endpoint with
  `from=2025-03-01&to=2025-03-31`, then the response is 401 with an empty body.
- AC-3 (R-1): Given a signed-in user with neither role, when they call the
  endpoint with no `to`, then the response is 403. Given no session, when the
  user calls the endpoint with `from=2025-02-30&to=2025-03-01`, then the
  response is 401.
- AC-4 (R-2, R-3): Given a signed-in analyst and rows dated 2025-02-28,
  2025-03-01, 2025-03-15, 2025-03-31, and 2025-04-01, when they call the
  endpoint with `from=2025-03-01&to=2025-03-31`, then the file contains exactly
  the rows dated 2025-03-01, 2025-03-15, and 2025-03-31.
- AC-5 (R-1, R-3): Given a signed-in admin and the same rows as AC-4, when they
  call the endpoint with the same query string, then the response is 200 with
  the same three rows.
- AC-6 (R-2): Given a signed-in analyst, when they call the endpoint with
  `from=2025-03-31&to=2025-03-01`, then the response is 400 with
  `{"error":"invalid_filter"}`.
- AC-7 (R-2): Given a signed-in analyst, when they call the endpoint with
  `from=2025-02-30&to=2025-03-01`, then the response is 400 with
  `{"error":"invalid_filter"}`.
- AC-8 (R-2): Given a signed-in analyst, when they call the endpoint with
  `from=2025-3-1&to=2025-03-31`, then the response is 400 with
  `{"error":"invalid_filter"}`.
- AC-9 (R-2): Given a signed-in analyst, when they call the endpoint with no
  `from`, or with no `to`, then each call returns 400 with
  `{"error":"invalid_filter"}`.
- AC-10 (R-2, R-4): Given a signed-in analyst and 10,001 rows dated in March
  2025, when they call the endpoint with `from=2025-03-01x&to=2025-03-31`, then
  the response is 400 with `{"error":"invalid_filter"}`, not 413.
- AC-11 (R-3): Given a signed-in analyst and rows for teams `a` and `B` on
  2025-03-02 and for team `C` on 2025-03-01, when they call the endpoint with
  `from=2025-03-01&to=2025-03-02`, then the response is 200 with
  `Content-Type: text/csv; charset=utf-8`, `Content-Disposition: attachment;
  filename="report.csv"`, the header line, then the rows in the order `C`, `B`,
  `a`, each record ending with LF.
- AC-12 (R-3): Given a signed-in analyst and a row for team `Acme, "Inc"` with
  `active_users` 1234, `sessions` 5600, and `avg_session_minutes` 4 on
  2025-03-01, and a row for team `Beta` on the same date with
  `avg_session_minutes` 4.25, when they call the endpoint with
  `from=2025-03-01&to=2025-03-01`, then the records are
  `2025-03-01,"Acme, ""Inc""",1234,5600,4.0` and the `Beta` record ends with
  `,4.3`.
- AC-13 (R-3): Given a signed-in analyst and, on 2025-03-01, rows whose team
  names are `x` plus LF plus `y`, and `x` plus CR plus `y`, when they call the
  endpoint with `from=2025-03-01&to=2025-03-01`, then each team cell is wrapped
  in double quotes and keeps its LF or CR.
- AC-14 (R-3): Given a signed-in analyst and no rows from 2025-04-01 to
  2025-04-30, when they call the endpoint with `from=2025-04-01&to=2025-04-30`,
  then the response is 200 and the body is the header line and one LF.
- AC-15 (Scope): Given a signed-in analyst and 600 rows dated from 2025-03-01
  to 2025-03-20, one row for each of 30 teams on each date, one of the teams
  `Alpha`, when they call the endpoint with
  `from=2025-03-01&to=2025-03-20&team=Alpha&page=2&limit=5`, then the response
  is 200 and the file holds all 600 rows in the order R-3 sets.
- AC-16 (R-4): Given a signed-in analyst and exactly 10,000 matching rows, when
  they call the endpoint with `from=2025-03-01&to=2025-03-31`, then the response
  is 200 with all rows. Given 10,001 matching rows, when they call the endpoint
  with the same query string, then the response is 413 with
  `{"error":"too_many_rows"}`.
- AC-17 (R-5): Given any 400, 401, 403, or 413 response above, when the response
  is inspected, then it has no `Content-Disposition` header and no CSV body, and
  a body, if present, has `Content-Type: application/json`.
- AC-18 (R-2): Given a signed-in analyst, when they call the endpoint with
  `from=2025-03-01&from=2025-03-02&to=2025-03-31`, then the response is 400 with
  `{"error":"invalid_filter"}`. Given the same caller, when they call the
  endpoint with `from=2025-03-01&to=2025-03-31&to=2025-04-01`, then the response
  is 400 with `{"error":"invalid_filter"}`.
