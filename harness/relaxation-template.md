# NNNN. Relax a baseline gate for one track

- **Status:** Proposed
- **Gate:** `one of the ten baseline gate names`
- **Track:** `the one track it applies to`
- **Report:** `path to the output of scripts/report-gates.mjs`
- **Expires:** YYYY-MM-DD
- **Accepted by:** `the code owner's name, filled in on acceptance`

## Context

What the gate costs and what the report shows: runs, failures, how many of
those failures were real defects, and minutes spent.

## Decision

What changes, for this one gate, track and repository, and what stays the
same.

## Consequences

What risk is accepted, and what would make the gate return before the expiry
date. At the expiry date the gate returns unless a new record cites a new
report.

The gates `security-gates`, `no-secrets` and `person-merges` never accept a
relaxation, and `check-harness.mjs` rejects a track that tries.
