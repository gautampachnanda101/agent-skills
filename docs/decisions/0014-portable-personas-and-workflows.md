# 0014. Portable personas and workflows

- **Status:** Accepted
- **Decided:** 2026-12-08

## Context

Decision 0013 rejected automatic orchestration because a model chose handoffs,
approvals and monitoring depended on the platform, and the plan's criteria
were not met. The repository now has seven role pages, but assistants cannot
load those roles as constraints.

## Decision

Keep skills portable. Store personas and workflows outside `skills/`:

- one persona JSON file per documented role;
- a portable workflow JSON file that names stages, persona, skill, artifacts,
  checks, and approval gates;
- a checker that rejects cycles, missing owners, out-of-role writes, author
  and reviewer reuse, and stages without a check or gate;
- per-assistant adapters generated from persona definitions, not hand-edited.

Personas never approve their own output. A person approves at workflow gates.

## Consequences

A persona is not a skill and does not change Agent Skills frontmatter.
Generated assistant agent files are best-effort: an assistant with no named-
agent format remains unverified. Each stage runs in a fresh session when the
adapter can isolate context.
