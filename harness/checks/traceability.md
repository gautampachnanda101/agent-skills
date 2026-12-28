---
name: traceability
command: node skills/change-implementer/scripts/check-traceability.mjs {specs} {plans}
severity: error
runs: [on-stage-end, in-ci]
output: exit-code-and-summary
timeout_seconds: 60
---

# traceability (check)

Fails when an acceptance criterion has no plan task, or a plan task has no
criterion.
