---
work: export-csv
workflow: feature
track: feature
started: 2026-01-01
stages:
  - id: specify
    status: open
baseline:
  - { gate: local-validation, status: passed, evidence: "make test passed" }
---

# State file template

Copy this file to `harness/state/<work>.md` when work starts, and change it in
the same commits as the work. A done stage records `author`, `artifact`, and,
for a gate, `approved_by`, `approved_at` and `artifact_sha256`.
