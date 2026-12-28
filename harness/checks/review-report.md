---
name: review-report
command: node skills/peer-code-review/scripts/check-review-report.mjs {review}
severity: error
runs: [on-stage-end, in-ci]
output: exit-code-and-summary
timeout_seconds: 60
---

# review-report (check)

Fails when a review report lacks evidence for a finding or a verdict.
