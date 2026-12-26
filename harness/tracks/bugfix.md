---
name: bugfix
description: Fix one known defect in existing code
workflow: feature
skip: [specify, review-spec]
gates: [plan, merge]
loops:
  fix: { rounds: 3 }
  review: { rounds: 2 }
---

# bugfix (track)

Runs the `feature` workflow without the specification stages. Every baseline gate stays on.
