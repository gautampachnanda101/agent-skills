---
name: feature
description: From request to reviewed change
stages:
  - id: specify
    skill: specification-author
    produces: specs/<name>.md
    gate: approve
  - id: review-spec
    skill: specification-review
    consumes: specs/<name>.md
    produces: reviews/<name>-spec.md
    reviewer: not-author
  - id: plan
    skill: change-plan-author
    consumes: specs/<name>.md
    produces: plans/<name>.md
    gate: approve
    checks: [plan-format, traceability]
    baseline: [small-planned-changes]
  - id: test-plan
    skill: test-plan-author
    consumes: plans/<name>.md
    produces: test-plans/<name>.md
    baseline: [tests-first]
  - id: implement
    skill: change-implementer
    consumes: plans/<name>.md
    produces: changes/<name>.md
    checks: [step-size]
    baseline: [local-validation, tests-first]
  - id: review
    skill: peer-code-review
    consumes: changes/<name>.md
    produces: reviews/<name>-code.md
    reviewer: not-author
    checks: [review-report]
    baseline: [independent-review, security-gates]
  - id: merge
    gate: approve
    consumes: reviews/<name>-code.md
    produces: merges/<name>.md
    baseline: [full-ci, documentation, changelog-version, no-secrets, person-merges]
---

# feature (workflow)

The default workflow for a new feature. Every stage names the skill that does
it, the files it reads and writes, and whether a person must approve it.
The `merge` stage has no skill: a named person merges, never the assistant.

Spec and test-plan checks are not listed because the bank has no script for
them yet; `check-harness.mjs` rejects a check whose command does not exist.
