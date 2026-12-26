---
name: security-patch
description: Fix a security finding fast, then review in full
workflow: feature
skip: [specify, review-spec]
gates: [plan, merge]
loops:
  fix: { rounds: 3 }
  review: { rounds: 2 }
---

# security-patch (track)

Runs the `feature` workflow without the specification stages, for a security finding. A full review follows the merge inside the window set by severity and impact (see the fast track in the plan), and `check-harness-state.mjs` enforces it. Every baseline and security gate stays on.
