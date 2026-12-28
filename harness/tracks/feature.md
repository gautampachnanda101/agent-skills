---
name: feature
description: A new feature, with every stage of the feature workflow
workflow: feature
loops:
  fix: { rounds: 3 }
  review: { rounds: 2 }
---

# feature (track)

Runs the whole `feature` workflow. Nothing is skipped, and the three
approval gates stay on.
