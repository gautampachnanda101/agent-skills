---
name: step-size
command: node skills/change-implementer/scripts/check-step.mjs --plan {plans} --step {step} {diff}
severity: error
runs: [on-stage-end, in-ci]
output: exit-code-and-summary
timeout_seconds: 60
---

# step-size (check)

Fails when a change leaves its plan step's files or size, or has no test.
