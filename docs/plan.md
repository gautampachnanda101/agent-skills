# Plan: skills for the whole development lifecycle

This plan extends the repository from four skills to a set that covers the
software lifecycle, from a rough idea to a reviewed release. Phases 1 to 7
are done with fourteen skills, including the CI and infrastructure review
skills added after the original twelve-skill plan; Phase 8 adds four more;
see [Progress](#progress). Each skill is
one job with a checkable output, useful to one person on its own, and a
person approves its result. It is for maintainers deciding what to build
next and in what order.

Contents:

- [Three levels of use](#three-levels-of-use)
- [Principles](#principles)
- [Phases at a glance](#phases-at-a-glance)
- [Phase 1: evals that watch what a skill does](#phase-1-evals-that-watch-what-a-skill-does)
- [Phase 2: levels and ownership](#phase-2-levels-and-ownership)
- [Phase 3: turn corrections into evals](#phase-3-turn-corrections-into-evals)
- [Phase 4: inception skills](#phase-4-inception-skills)
- [Phase 5: verification skills](#phase-5-verification-skills)
- [Phase 6: delivery skills](#phase-6-delivery-skills)
- [Phase 7: role pages](#phase-7-role-pages)
- [Phase 8: an enforceable delivery workflow](#phase-8-an-enforceable-delivery-workflow)
- [Deferred: multi-agent orchestration](#deferred-multi-agent-orchestration)
- [Every suggested skill, and what happens to it](#every-suggested-skill-and-what-happens-to-it)
- [Progress](#progress)

## Three levels of use

A skill can serve one person, a team, or a business process. Each level
needs more than the one before it:

| Level | Who uses it | Who checks the output | What it needs |
| --- | --- | --- | --- |
| Personal | One person, for their own recurring work | That person | The skill and the sources they already use |
| Team | Several people, through a shared repository or plugin | The team, with a named owner | An owner, versions, a changelog, and corrections that feed back into the skill |
| Process | Systems of record, across teams | Approvers at fixed points | Integration, approval points, and monitoring |

This plan builds for the first two levels. Every skill must pay off for one
person before it joins a chain, and every shared skill has an owner and a
way to learn from corrections. Chaining skills into an automated process is
deferred until single skills prove reliable and used. Only
`backstage-catalog-builder` touches a system of record today, and it already
has the third level's safeguards: a dry run, explicit approval, and a check
that the catalog ingested what was registered.

## Principles

These carry over from the work so far, and every phase must keep them:

- **Useful alone, for one person.** A skill works without any other skill
  upstream or downstream. Handoffs between skills are optional extras.
- **Someone owns every shared skill.** Ownership is checked, not assumed.
- **Corrections become evals.** A mistake found in review becomes a failing
  eval case first, then the smallest change to the skill that fixes it.
- **A skill is one job with an output you can check.** A skill earns its
  place with a repeatable procedure and a contract a grader can test. Work an
  assistant already does well, such as writing code, is not a skill.
- **The writer never grades its own work.** Each authoring skill has a
  separate review skill or grader, judged against the spec, not against the
  author's assumptions.
- **Read, suggest, then confirm once.** Skills gather evidence from the
  repository, propose values, and write nothing a person has not confirmed.
- **A person approves every result.** A skill stops at its gate and says
  what it needs approved.
- **Every skill ships with evals, a grader, and fixtures,** and passes them
  before release ([decision 0002](decisions/0002-grade-skill-replies-with-answer-keys.md)).
- **Skills follow the Agent Skills spec and work in any assistant.** Roles
  and handoffs live in documentation, not in a new file format.
- **Each skill is released with its evidence.** A new skill gets its own
  changelog entry and eval results. Several can share a release, as eight
  did in 2.0.0.

## Phases at a glance

| Phase | Delivers | Size | Depends on |
| --- | --- | --- | --- |
| 0. Foundations | Reply evals, graders, CI checks, versioning, decision records | Done | — |
| 1. Behaviour evals | Evals that run an assistant with tools in a fixture repository | Large | 0 |
| 2. Levels and ownership | Each skill's level, reviewer, and owner; checks that enforce ownership | Small | 0 |
| 3. Corrections into evals | `skill-correction`: a correction becomes a failing eval and a skill fix | Medium | 1 |
| 4. Inception | `specification-author`, `specification-review`, `decision-record-author` | Large | 1, 3 |
| 5. Verification | `test-plan-author`, `security-review` | Large | 1, 3 |
| 6. Delivery | `change-plan-author`, `release-notes-author`, links to existing skills | Medium | 1, 3 |
| 7. Role pages | A page per role listing its skills, inputs, outputs, and approvals | Small | 4, 5, 6 |
| 9. Lifecycle harness | Workflows, tracks, checks, state, four bounded loops, fifteen more skills, a security design for the harness itself and seven more role pages | Large | 8 |

Seven phases follow the foundations. Phase 2 can run alongside phase 1.
Phases 4 to 6 need no particular order, because every skill stands alone;
build the one people would use most first.

## Phase 1: evals that watch what a skill does

Today's evals send a prompt with no tools and grade the reply. They cannot
show whether a skill read the repository before asking, ran the checks it
claims, or wrote a file before it was confirmed. Every later skill acts on a
repository, so this comes first.

**Deliver:**

- `make skill-agent-evals`. Each run copies a fixture repository to a
  temporary folder, installs every skill, and runs an assistant with tools
  through an adapter: `claude-code`, or `openai`, a built-in agent for any
  OpenAI-compatible model server, including local ones.
- Assistant-neutral contracts, and recorded transcripts that the test suite
  grades with no model, so CI never pays for a model call.
- Graders for the transcript and the folder afterwards: which files were
  read, which commands ran, which files changed, and in what order.
- Cases for the four existing skills:
  - reads the evidence before asking (`CODEOWNERS`, descriptors)
  - writes nothing before confirmation
  - runs the checker it reports running
  - the right skill loads for its task, and none loads for an unrelated one
- Decision record 0008 for the design, including cost and sandboxing.

**Done when:** each existing skill has at least two behaviour cases that pass
three runs in three, the selection and decline cases pass, and a full run's
cost is recorded.

## Phase 2: levels and ownership

Make the team level's needs checkable: who owns each shared skill, who
reviews its output, and when its evidence is out of date.

**Deliver:**

- A *Levels* table on the skills overview page: each skill's level, who
  reviews its output, and its owner.
- A `CODEOWNERS` file covering `skills/`, and a test that fails if a skill
  has no owner there or no `metadata.author`.
- A report of stale recordings: a recorded transcript older than its skill's
  current version is listed by `make status`, so it can be re-recorded
  before the next release. It is a report, not a failing check, because
  re-recording needs a model run.

**Done when:** every skill has an owner and a level, and the stale report
lists exactly the recordings older than their skill.

## Phase 3: turn corrections into evals

A shared skill improves when a correction from review changes it for next
time. This repository does that by hand today; this phase makes it a skill.

**Deliver:**

- `skill-correction`. Given a skill and a correction, such as "the review
  approved a change with failing tests", it:
  1. writes a behaviour eval case and a fixture that reproduce the mistake
  2. shows the case failing, or explains why it cannot fail yet
  3. proposes the smallest change to the skill that should fix it
  4. re-runs the case and the skill's other cases, and reports the results

  It writes nothing before the correction and the fixture are confirmed.

**Done when:** it turns at least three real corrections from this
repository's history into failing cases and passing fixes, and passes its
own evals.

## Phase 4: inception skills

Turn a rough request into a specification and record the decisions behind
it, before any code is written.

**Deliver, one release each:**

1. `specification-author`. It reads the repository and the request, asks
   three to five questions that change the outcome (edge cases, users,
   non-goals), suggests answers from evidence, and writes a specification
   with user stories, requirements, and Given/When/Then acceptance criteria.
   It covers splitting a large request into a first release and follow-ups.
2. `specification-review`. It checks a specification for ambiguous or
   untestable criteria, missing non-goals, and conflicts with the
   repository. It is the verifier for 1.
3. `decision-record-author`. It writes a decision record with the context,
   the options considered, and the consequences, using the repository's own
   template if it has one.

Each writes a file a person can use alone; none needs another skill.

**Done when:** each skill passes its reply and behaviour evals, and its
baseline without the skill is recorded.

## Phase 5: verification skills

Prove the change does what the specification says, independently of whoever
wrote it.

**Deliver, one release each:**

1. `test-plan-author`. It maps every acceptance criterion to unit,
   integration, or end-to-end tests, including negative and boundary cases,
   and writes failing tests first when asked. It reads the specification,
   not the implementation. With no specification, it asks for the
   acceptance criteria instead.
2. `security-review`. It reviews a diff for injection, broken authentication
   or authorization, exposed secrets and personal data, unsafe
   deserialization, and dependency or licence risk. It uses the
   repository's scanners where configured, in the same report shape as
   `peer-code-review`.

**Done when:** each skill finds the defects planted in its fixtures, raises
nothing above minor on a clean companion, and passes its behaviour evals.

## Phase 6: delivery skills

Plan the work in reviewable steps, and describe what shipped.

**Deliver:**

1. `change-plan-author`. It breaks an approved specification or design into
   ordered, independently reviewable tasks, each with its files, its checks,
   and a size that fits one review. A written request is enough input.
2. `release-notes-author`. It drafts notes from the changelog and merged
   changes, with migrations, breaking changes, and how to roll back. It
   generalizes the release routine this repository already uses.
3. Links, not copies, for work that well-tested skills elsewhere already
   do, such as CI setup, commit messages, pull request descriptions, and
   Dependabot reviews, listed on the role pages.

**Done when:** both skills pass their evals.

## Phase 7: role pages

Give each role a page to start from, as documentation usable in any
assistant.

**Deliver:**

- A page for each role: product, architect, developer, QA, security, and
  operations. Each lists its skills, what each reads and writes, and what a
  person approves.
- Where one skill's output can feed another, such as a specification read by
  `test-plan-author`, the page says so. Each skill still works alone.

**Done when:** every built skill appears on a role page, and every role page
links only to skills that exist or are listed as planned.

## Phase 8: an enforceable delivery workflow

Make every step from request to review checkable in any repository that
installs the bank, as accepted in
[decision 0013](decisions/0013-enforceable-delivery-workflow.md).

| Task | Files | Check | Size | Depends on |
| --- | --- | --- | --- | --- |
| 1. Record the decision and this phase | `docs/decisions/0013-enforceable-delivery-workflow.md`, `docs/decisions/index.md`, `docs/plan.md` | `check-decision-record.mjs --dir docs/decisions`; `check-page.mjs` | S | — |
| 2. Add the shared rules on untrusted content, sensitive data, and missing baselines | Each content-reading `skills/*/SKILL.md`, `docs/steering.md`, `CHANGELOG.md` | `tests/skills-spec.test.cjs`; `scripts/check-versions.mjs` | M | 1 |
| 3. Add eval cases for the shared rules, starting with a planted instruction in a reviewed diff | `skills/{peer-code-review,security-review,documentation-review}/evals/agent-evals.json` and fixtures | `tests/agent-evals.test.cjs` | M | 2 |
| 4. Give each change-plan step a reference example and a commit and rollback point | `skills/change-plan-author/SKILL.md`, `scripts/check-change-plan.mjs`, its tests and evals | `check-change-plan.test.cjs` | M | 1 |
| 5. Check that new dependencies exist and are not near-misses of well-known names | `skills/security-review/SKILL.md`, `scripts/check-dependencies.mjs`, its tests and evals | New checker tests, offline by default | M | 1 |
| 6. Add `change-implementer` and register it | `skills/change-implementer/`, `README.md`, `docs/skills/`, `docs/usage.md`, `mkdocs.yml`, `.github/CODEOWNERS` | `tests/skills-spec.test.cjs`; `tests/ownership.test.cjs` | M | 4 |
| 7. Check a step's diff against its plan step | `skills/change-implementer/scripts/check-step.mjs`, its tests, `.pre-commit-hooks.yaml` | `check-step` tests on fixture diffs | M | 6 |
| 8. Check traceability from specification to plan, test plan, and change | `skills/change-implementer/scripts/check-traceability.mjs`, its tests, `.pre-commit-hooks.yaml` | `check-traceability` tests on linked and broken fixtures | M | 6 |
| 9. Add `repository-guardrails` with permission templates per assistant | `skills/repository-guardrails/`, including production command families | Template tests per assistant format | M | 1 |
| 10. Add the pull-request template, CI job, pre-commit and AI-use policy templates | `skills/repository-guardrails/templates/`, their tests | Template tests; `check-page.mjs` on the policy | M | 7, 8, 9 |
| 11. Register `repository-guardrails` with evals and docs | `README.md`, `docs/skills/`, `docs/hard-rules.md`, `docs/usage.md`, `mkdocs.yml`, `.github/CODEOWNERS` | `tests/ownership.test.cjs`; `tests/agent-evals.test.cjs` | M | 10 |
| 12. Add `repository-instructions-author` with its checker and registration | `skills/repository-instructions-author/`, registration files | Checker tests; `tests/ownership.test.cjs` | M | 1 |
| 13. Record verified assistants and models, and fail a release on stale recordings | `docs/skills/index.md`, `scripts/check-versions.mjs` or the release script, tests | New stale-release tests | M | 6, 9, 12 |
| 14. Add fixtures for several stacks, a monorepo, and a repository with no tests or CI | Fixtures for the new and changed skills | `tests/agent-evals.test.cjs` | M | 3, 7, 11 |
| 15. Record behaviour runs for new and stale skills | `skills/*/tests/agent-transcripts/` | Recordings graded by the test suite; a person approves the paid runs | S | 13, 14 |
| 16. Update the principles, role pages, plugin metadata, and changelog | `docs/plan.md`, `docs/roles/`, `.claude-plugin/plugin.json`, `CHANGELOG.md` | `claude plugin validate --strict .`; full pre-commit | M | 15 |
| 17. Add `grounded-question-answering` | `skills/grounded-question-answering/`, vetted-source configuration and readers, registration files | Reply and behaviour evals: each material claim has a source, conflicts and gaps are reported, and podcast/blog sources cannot support an unconfirmed fact | M | 16 |

Task 17 accepts URLs, Word, Excel, PDF, Markdown, text, and image inputs,
plus local or open-source repository paths. User-provided sources are the
source of truth; established standards supplement them and are checked
against the actual implementation. Answers cite every material claim,
distinguish specification requirements from implementation observations and
inference, and report conflicts or missing evidence instead of inventing an
answer. A vetted-source YAML configuration names approved standards,
repositories, and domains. Podcasts and blogs may provide leads, but cannot
support an otherwise unconfirmed factual answer. The skill declares optional
file-extraction, OCR, spreadsheet, and network dependencies rather than
assuming them.

Risks: `repository-guardrails` writes configuration that changes how
assistants and CI behave, so it previews every file and needs its own `ask`
rules. Assistant setting formats change without notice. Task 15 needs paid
model runs, and assistants with no recorded runs stay listed as unverified.

**Done when:** every new and changed skill passes its reply and behaviour
evals with current recordings, and a fixture repository with the gates
installed rejects a change with no plan step, no failing test first, or a
diff outside its step.

## Phase 9: the lifecycle harness, loops and personas

Cover every step from idea to feedback, for every role, as proposed in
[decision 0014](decisions/0014-lifecycle-harness-loops-and-personas.md). It
runs over several releases. Each task is finished, with its evals, before
the next starts, and the decision stays Proposed until a person accepts it.

| Task | Files | Check | Size | Depends on |
| --- | --- | --- | --- | --- |
| 1. Accept the decision and replace the deferred-orchestration section | `docs/decisions/0014-*.md`, `docs/decisions/index.md`, `docs/plan.md` | `check-decision-record.mjs --dir docs/decisions`; `check-page.mjs` | S | — |
| 2. Define the harness files: workflow, track, check and state formats, with one workflow (`feature`) and one track | `harness/`, `docs/harness.md` | A new checker validates every harness file against its format; tests on valid and broken fixtures | M | 1 |
| 3. Check state: a gate was passed, an approval has an author, a stage did not run twice | `scripts/check-harness-state.mjs`, its tests | Tests on fixtures with a skipped gate, a forged approval and a resumed run | M | 2 |
| 4. Fix-until-the-check-passes loop, with a round limit and a stop on a repeated failure | `harness/loops/fix.md`, `scripts/check-loop.mjs`, evals | Loop checker tests; a behaviour eval that hits the limit and asks a person | M | 3 |
| 5. Review-and-revise loop, with a reviewer that is never the author | `harness/loops/review.md`, checker, evals | A behaviour eval where the author tries to grade its own work | M | 3 |
| 6. Lifecycle loop: feedback becomes a new request linked to its origin | `harness/loops/lifecycle.md`, checker | Traceability checker extended to feedback links | M | 3 |
| 7. Scheduled loop, read-only, with one command (`run-scheduled-check.mjs`) that any scheduler can call, and adapters for CI, an operating system timer and any assistant | `harness/loops/scheduled.md`, `scripts/run-scheduled-check.mjs`, `harness/adapters/` | Command and adapter tests; each adapter calls only the command; a behaviour eval that refuses to write | M | 3 |
| 8. More tracks: `bugfix`, `new-product`, `security-patch`, `infrastructure` | `harness/tracks/` | Harness checker; one fixture run for each | M | 2 |
| 9. Design: `design-brief-author`, `accessibility-review` | `skills/`, registration files, evals | Reply and behaviour evals; ownership test | M | 2 |
| 10. Data and ML: `data-contract-author`, `model-evaluation-review` | As above | As above | M | 2 |
| 11. Reliability: `slo-author`, `incident-review`, `runbook-author` (writes and reviews a runbook, never runs one) | As above | As above, plus a case that refuses to act on production | M | 2 |
| 12. Delivery management: `delivery-plan-author`, `status-report-author` | As above | As above | M | 2 |
| 13. Compliance and support: `compliance-evidence-review`, `support-triage-author` | As above | As above | M | 2 |
| 14. Role pages for UX and design, data and ML, SRE and platform, engineering manager, technical writer, compliance and support | `docs/roles/` | `tests/roles.test.cjs` | M | 9 to 13 |
| 15. Record behaviour runs for the new skills and loops | `skills/*/tests/agent-transcripts/` | Recordings graded by the test suite; a person approves the paid runs | S | 4 to 13 |
| 17. Secure the harness: a threat model, a command allow-list, a redaction check, per-stage `allow` lists, the ten named security gates S1 to S10, the `security-patch` track with its severity-and-impact review window; and add `threat-model-author`, `privacy-review` and `vulnerability-triage` | `harness/`, `scripts/check-harness*.mjs`, `skills/`, registration files, CODEOWNERS | Checker tests on a changed check command, a leaked token and a removed gate; reply and behaviour evals for the three skills | M | 2, 3 |
| 18. Ways of working and the baseline gates: the `ways-of-working.md` format, the baseline gate list and its checker, the gate report and the relaxation record, and `harness-setup` with its install check; offer the harness as an optional module in `repository-guardrails` | `harness/`, `scripts/check-harness*.mjs`, `skills/harness-setup/`, `skills/repository-guardrails/`, registration files | Checker tests on a track that removes a baseline gate and on a ways-of-working file that does; install check on a repository with and without guardrails; evals | M | 2, 3 |
| 19. Add six independent review skills that pair with Topologue but never require it: `architecture-evidence-review`, `architecture-design-review`, `architecture-change-impact`, `architecture-drift-review`, `bill-of-materials-review`, `compliance-evidence-review` | `skills/architecture-*`, `skills/bill-of-materials-review`, `skills/compliance-evidence-review`, registration files | Reply and behaviour evals; a check that no skill requires `topo` | L | 2 |
| 16. Update the principles, README, plugin metadata and changelog | `docs/plan.md`, `README.md`, `.claude-plugin/plugin.json`, `CHANGELOG.md` | `claude plugin validate --strict .`; full pre-commit | M | 15 |

Risks: the harness could be bypassed because a model reads and writes its
state, so task 3 makes a checker the judge. Loops can run away, so each has a
round limit and a stop a script can test. Several of the new skills sit in
areas the plan marked as not yet ready for fixtures (incident work, design),
so each ships with fixtures before it ships at all. No skill acts on
production. No engine is built in this phase.

**Done when:** a fixture repository can run the `feature` and `bugfix`
tracks from request to review, stop and resume, and a skipped gate, a forged
approval or a loop that passes its limit is rejected by a checker.

## Deferred: multi-agent orchestration

Running several skills as a chain, with an approval between each step, is
the process level. It needs integration, approval points, and monitoring,
and it pays off only once the single skills are reliable and used.
Phase 9 builds the data and checker part of it. An engine stays deferred, and the
rest of this section applies to it. Revisit an engine when:

- the skills in phases 4 to 6 pass three behaviour runs in three, and
- people use two or more of them together often enough that the handoff is
  the slow part.

## Every suggested skill, and what happens to it

The Gemini plan suggested these skills. Each is built, merged into another,
covered by an existing skill, linked to elsewhere, or not built.

| Suggested | Outcome | Where |
| --- | --- | --- |
| intent-clarifier | Merged | `specification-author` |
| prd-generator, spec-writer | Merged | `specification-author` |
| user-story-splitter, scope-slicer | Merged | `specification-author` |
| acceptance-criteria-writer | Merged | `specification-author` |
| adr-writer | Built | `decision-record-author` |
| api-contract-designer, api-and-schema-designer | Not yet | Revisit after phase 7; needs framework-specific fixtures |
| schema-modeler | Not yet | As above |
| threat-modeler | Merged, in part | `security-review` covers the diff; a design-level threat model is not yet planned |
| codebase-mapper | Covered | Every skill reads the repository first; `backstage-catalog-builder` models it |
| task-planner | Built | `change-plan-author` |
| spec-to-code-implementer, code-implementer | Built | `change-implementer` implements one confirmed plan step, test first, with deterministic file, size, and traceability checks |
| refactor-engine, refactor-and-lint | Not built | The assistant refactors; lint hooks verify |
| doc-sync | Covered | `documentation-author` and `documentation-review` |
| test-plan-generator | Built | `test-plan-author` |
| unit-integration-test-writer, test-writer | Merged | `test-plan-author` writes failing tests first |
| bug-reproducer | Merged | `test-plan-author`: a failing reproduction before a fix |
| coverage-auditor | Merged | `test-plan-author` maps criteria to tests |
| diff-security-auditor, sast-triage | Built | `security-review` |
| dependency-auditor, dependency-and-license-checker, license-scanner | Merged | `security-review` |
| iac-policy-checker | Built | `infrastructure-change-review` |
| ci-pipeline-builder, ci-cd-generator | Linked | An existing CI setup skill |
| terraform-generator | Not built | Generation without a checkable contract; review covers it |
| release-notes-drafter | Built | `release-notes-author` |
| log-root-cause-analyzer, incident-triager | Not yet | Needs incident fixtures; revisit after phase 7 |
| runbook-executor | Not built | Acts on production; outside what a skill should do |

## Progress

| Phase | Status |
| --- | --- |
| 0. Foundations | Done in 2.0.0 |
| 1. Behaviour evals | Contracts, `claude-code` and `openai` adapters, and recordings done. A capable model passes every case, three runs in three; an OpenCode adapter remains |
| 2. Levels and ownership | Done: owners, levels, and the stale-recording report. All nine recordings predate version tracking and need re-recording |
| 3. Corrections into evals | Done. Three real corrections: one skill fix (2 of 6 to 3 of 3), one grader fix, and one model-capability result with no skill change |
| 4. Inception | Done: `specification-author`, `specification-review`, `decision-record-author` |
| 5. Verification | Done: `test-plan-author`, `security-review` |
| 6. Delivery | Done: `change-plan-author`, `release-notes-author` |
| 7. Role pages | Done: seven role pages, checked against the skills |
| 8. Enforceable delivery workflow | Tasks 1–14 and task 17 implemented; task 15 behaviour re-recording is running after the model session reset, then task 16 releases 3.0.0 |
| Multi-agent orchestration | Deferred |
