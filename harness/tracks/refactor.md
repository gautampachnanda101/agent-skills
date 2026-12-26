---
name: refactor
description: Change structure without changing behaviour
workflow: feature
skip: [specify, review-spec]
gates: [plan, merge]
loops:
  fix: { rounds: 3 }
  review: { rounds: 2 }
---

# refactor (track)

Runs the `feature` workflow without the specification stages. Every baseline gate stays on.
