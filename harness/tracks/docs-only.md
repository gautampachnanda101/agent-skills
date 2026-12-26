---
name: docs-only
description: Change documentation only
workflow: feature
skip: [specify, review-spec]
gates: [plan, merge]
loops:
  fix: { rounds: 3 }
  review: { rounds: 2 }
---

# docs-only (track)

Runs the `feature` workflow without the specification stages. Every baseline gate stays on.
