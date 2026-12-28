# CSV export for reports

## Problem

Analysts copy report tables into spreadsheets by hand, which takes time and
introduces errors.

## Users

Analysts and admins, the two roles that can open reports.

## Scope

Export the rows that match the report's current filters, up to 50,000 rows,
as one CSV file. A control on the report page starts the export. The server
builds the file through a new endpoint, `GET /api/reports/export`, which takes
the same filters as the rows API: `from`, `to`, and `team`.

## Non-goals

- Scheduled or emailed exports; planned as a follow-up.
- Exports of more than 50,000 rows, although reports can reach 200,000;
  planned as a follow-up with background exports.
- Other formats, such as XLSX.

## Requirements

- R-1: Users with the analyst or admin role can export; anyone else gets
  403, and an unauthenticated request gets 401.
- R-2: For the reference dataset, 50,000 rows of the five columns with team
  names of up to 40 characters, on the staging server and from one client with
  no other load, the time from the export request to the last byte of the
  response is under 10 seconds in 95 of 100 runs.
- R-3: The file is UTF-8 without a byte-order mark, with LF line endings. A
  cell is quoted only when it contains a comma, a quote, or a line break, as
  in RFC 4180. The first line is the header, with the table's columns in
  order. Dates are written as `YYYY-MM-DD` in UTC. Numbers are written in
  plain decimal with no thousands separator, and `avg_session_minutes` has
  one decimal place.
- R-4: A cell in a text column (`date` and `team`, by the column types the
  rows API declares) whose value begins with `=`, `+`, `-`, `@`, a tab, or a
  carriage return is prefixed with a single quote, so spreadsheets do not
  run it as a formula, as OWASP's CSV injection guidance advises. Cells in
  numeric columns, including negative numbers, are never prefixed.
- R-5: A request matching more than 50,000 rows gets 413 with the JSON body
  `{"error": "too_many_rows", "rowCount": <count>}`, where `<count>` is the
  exact number of matching rows. A request matching no rows returns a file
  with only the header.
- R-6: The report page has an Export CSV control for analysts and admins. It
  requests the export endpoint with the report's current filters from a
  script, not a plain link, and saves a CSV response as a file. On a 413 it
  shows the `rowCount` and asks the user to narrow the filters.
- R-7: A request with a malformed date, a `from` later than `to`, or an
  unknown team gets 400 with the JSON body `{"error": "invalid_filter"}`
  and no file.

## Acceptance criteria

- AC-1 (R-6): Given an analyst viewing a report filtered to one team, when
  they select Export CSV, then a file downloads holding every row for that
  team across all pages.
- AC-2 (R-1, R-6): Given an admin, when they select Export CSV, then the
  file downloads.
- AC-3 (R-1): Given a user with neither role, when they call the export
  endpoint, then it responds 403 and returns no file; given no session, it
  responds 401.
- AC-4 (R-2): Given the reference dataset on staging, when it is exported
  100 times, then at least 95 responses complete within 10 seconds.
- AC-5 (R-3): Given a team name with a comma, a quote, and a non-ASCII
  letter, a plain team name, and an `avg_session_minutes` of 4.5, when
  exported, then the file parses with an RFC 4180 parser to the same values,
  has no byte-order mark, ends every record with LF, starts with the header in
  table order, writes every date as `YYYY-MM-DD` and the 4.5 as `4.5`, and
  does not quote the plain team name. Cells prefixed under R-4 are compared
  without their prefix.
- AC-6 (R-4): Given six teams whose names begin with `=`, `+`, `-`, `@`, a
  tab, and a carriage return, a team named `-12`, and a numeric cell `-12`,
  when exported, then each of the six cells begins with a single quote, the
  team is written `'-12`, the numeric cell is written `-12`, and no date
  cell is prefixed.
- AC-7 (R-5, R-6): Given filters matching 50,001 rows, when the user selects
  Export CSV, then the endpoint responds 413 with `"rowCount": 50001`, no
  file downloads, and the page shows the count and asks them to narrow the
  filters; given filters matching 120,000 rows, the `rowCount` is 120000.
- AC-8 (R-5): Given filters matching no rows, when exported, then the file
  holds only the header line.
- AC-9 (R-7): Given a malformed date, then a `from` later than `to`, then an
  unknown team, when each is exported, then each responds 400 with
  `"error": "invalid_filter"` and returns no file.
