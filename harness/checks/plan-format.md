---
name: plan-format
command: node skills/change-plan-author/scripts/check-change-plan.mjs {plans}
severity: error
runs: [on-stage-end, in-ci]
output: exit-code-and-summary
timeout_seconds: 60
---

# plan-format (check)

Fails when a change plan has a task with no files, check or size, a task
over the review limit, or a hard-to-undo task with no rollback.
