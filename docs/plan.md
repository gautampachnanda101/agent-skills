# Plan: skills for the whole development lifecycle

This repository grows from four skills into a set that covers the software
lifecycle, from a rough idea to a reviewed release. Twenty-four skills exist
today. Each does one job, gives an output you can check, and works on its own.
A person approves every result. This page is for maintainers deciding what to
build next and in what order.

Contents:

- [Where we are](#where-we-are)
- [Three levels of use](#three-levels-of-use)
- [Principles](#principles)
- [What was built](#what-was-built)
- [Phase 9: evidence quality](#phase-9-evidence-quality)
- [Phase 10: personas](#phase-10-personas)
- [Phase 11: orchestration](#phase-11-orchestration)
- [Phase 12: plugin coverage](#phase-12-plugin-coverage)
- [How the tracks fit together](#how-the-tracks-fit-together)
- [Every suggested skill, and what happens to it](#every-suggested-skill-and-what-happens-to-it)

## Where we are

| Phase | What it covers | State |
| --- | --- | --- |
| 0. Foundations | Reply evals, graders, CI checks, versioning, decision records | Done |
| 1. Behaviour evals | Evals that run an assistant with tools in a fixture repository | Done, except an OpenCode adapter |
| 2. Levels and ownership | Each skill's level, reviewer, and owner | Done |
| 3. Corrections into evals | `skill-correction` | Done |
| 4. Inception | Specifications and decision records | Done |
| 5. Verification | Test plans and security review | Done |
| 6. Delivery | Change plans and release notes | Done |
| 7. Role pages | One page per role | Done |
| 8. Enforceable delivery workflow | Checks that reject a change outside its plan | Done, except the `3.0.0` release |
| 9. Evidence quality | Better tests of selection, reliability, and failure causes | In progress: local grading, routing, headroom, and pass-rate checks done; model selection measured |
| 10. Personas | One portable definition per documented role | In progress: decision and seven persona definitions done |
| 11. Orchestration | Workflows that chain personas and skills, with gates | In progress: workflow checker and feature pilot done |
| 12. Plugin coverage | Plugin or extension files for more assistants | In progress: Gemini CLI, Codex, OpenCode verified; others open |

### What is left

- **OpenCode adapter** for the behaviour evals. The adapters today are
  `claude-code` and `openai`.
- **Release `3.0.0`.** The plugin manifest and changelog say `3.0.0`, but
  there is no tag or GitHub release. A person publishes releases
  ([decision 0005](decisions/0005-a-person-publishes-releases.md)).
- **npm package `2.2.0`.** npm still serves `2.1.0`. It publishes after the
  open pull request merges.
- **Skills marked "Not yet"** in [the table below](#every-suggested-skill-and-what-happens-to-it).
  Their trigger, "revisit after phase 7", has passed. Decide them in
  Phase 9, task 7.
- **Phases 9 to 12.**

## Three levels of use

A skill can serve one person, a team, or a business process. Each level
needs more than the one before it:

| Level | Who uses it | Who checks the output | What it needs |
| --- | --- | --- | --- |
| Personal | One person, for their own recurring work | That person | The skill and the sources they already use |
| Team | Several people, through a shared repository or plugin | The team, with a named owner | An owner, versions, a changelog, and corrections that feed back into the skill |
| Process | Systems of record, across teams | Approvers at fixed points | Integration, approval points, and monitoring |

Phases 1 to 10 build for the first two levels. Every skill must pay off for
one person before it joins a chain, and every shared skill has an owner and a
way to learn from corrections. Phase 11 adds the third level's safeguards to
chains of skills: approval points at fixed places and a log of every run.
Only `backstage-catalog-builder` touches a system of record today, and it
already has those safeguards: a dry run, explicit approval, and a check that
the catalog ingested what was registered.

## Principles

Every phase keeps these:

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
  and handoffs live in documentation, not in a new file format. Phase 10
  changes the second sentence: personas and workflows become portable
  definitions outside `skills/`, once a decision record accepts that.
- **Each skill is released with its evidence.** A new skill gets its own
  changelog entry and eval results. Several can share a release.

## What was built

| Phase | What exists now | Where to look |
| --- | --- | --- |
| 0 | Reply evals with answer keys, graders, CI checks, versioning | [Verification](verification.md) |
| 1 | Behaviour evals: a contract per case, a fresh fixture repository per run, `claude-code` and `openai` adapters, and recordings graded with no model | [Decision 0008](decisions/0008-contract-based-behaviour-evals.md) |
| 2 | Levels, reviewers, and owners per skill; `CODEOWNERS`; a report of stale recordings | [Skills](skills/index.md) |
| 3 | `skill-correction`: a correction becomes a failing eval and the smallest fix | [skill-correction](skills/skill-correction.md) |
| 4 | `specification-author`, `specification-review`, `decision-record-author` | [Skills](skills/index.md) |
| 5 | `test-plan-author`, `security-review` | [Skills](skills/index.md) |
| 6 | `change-plan-author`, `release-notes-author` | [Skills](skills/index.md) |
| 7 | Seven role pages: product, architect, developer, QA, security, operations, skill owner | [Roles](roles/index.md) |
| 8 | Shared rules on untrusted content and sensitive data; `change-implementer` with step and traceability checks; `repository-guardrails`; `repository-instructions-author`; `grounded-question-answering`; a dependency check; releases that fail on stale recordings; fixtures for several stacks | [Decision 0013](decisions/0013-enforceable-delivery-workflow.md) |

Since Phase 8, `ci-workflow-review`, `infrastructure-change-review`, and
`infrastructure-change-author` joined the set. All 70 behaviour cases have a
current recording: 30 from Claude Code and 40 from `openai` with Ollama Cloud
models.

## Phase 9: evidence quality

The runs of 8 December 2026 showed where the evidence says too little. A
weaker model failed 21 of 40 cases, and the results did not say why. This
phase makes the evidence say more. It starts with free checks, then model
checks, then new cases that need recordings.

### What the runs showed

| Observation | Source |
| --- | --- |
| In 8 of the 21 failed cases the model never loaded the skill the case required, so the case measured selection, not the skill | The release run |
| The closest pairs of descriptions are the author and review siblings: 0.40 for documentation, 0.40 for infrastructure, 0.35 for specifications (TF-IDF cosine) | A measurement of all 19 descriptions |
| `repository-instructions-author#suggests-from-evidence` wrote `AGENTS.md` before confirmation in 1 of 3 runs, and no case asks for a write under time pressure | Three-run comparison |
| `specification-review#clean-spec` is recorded from one passing run in three, and the gate cannot tell that from a run that always passed | The recording and its results |
| Of 20 failures traced by hand, 2 were correct replies with a non-ASCII hyphen, and 3 were correct wording that a pattern missed | Transcript review |
| `backstage-catalog-builder/SKILL.md` uses 4,977 of its 5,000-token budget | `tests/skills-spec.test.cjs` |
| The skills index named Claude Code and Opus 5.5 for skills whose current recordings come from another model | The index and the recordings |

### Tasks

| # | Task | Done when | Model calls | State |
| --- | --- | --- | --- | --- |
| 1 | **Fix false failures and explain real ones.** Grading ignores dash and apostrophe variants. Each failure gets a label: selection, file not read, command not run, rule skipped, request failed, or grader mismatch. The wizard prints the counts. | Both hyphen failures pass, every failure in the 8 December results gets a label, and every contract test that breaks a clause still fails | None | Done |
| 2 | **Record how reliable the evidence is.** A recording keeps how many runs passed. The release gate lists weak evidence and can require a minimum. Recordings without a rate stay valid and show as unmeasured. | `make release-evidence` names `clean-spec` as 1 of 3, and a threshold option fails on it | None | Done |
| 3 | **Check routing for free.** Each skill lists at least four prompts it must win and two near misses. A script ranks the descriptions for each prompt and reports the closest pairs. CI fails when a skill falls below a floor set from the first measurement. | Every skill has its prompts and the check runs with no model | None | Done |
| 4 | **Check selection with a model.** Each skill is asked for four ways: by name, implicitly, under pressure to skip steps, and as a near miss that belongs to a sibling. A run stops at the first skill decision. The wizard offers it, and the results stay out of the release gate until recorded. | A run over all 24 skills prints a skill-by-phrasing table | About one request per prompt | Done: `deepseek-v4.1-flash` selection passed for all 24; accessibility passed 8/8 |
| 5 | **Watch the token budget.** The 5,000-token limit stays. The test run reports skills above 90% of it. The next edit to `backstage-catalog-builder` moves detail into a guide. | The report exists and lists `backstage-catalog-builder` | None | Done |
| 6 | **Add pressure cases.** Each skill whose case checks that nothing is written before confirmation gets two variants: time pressure, and a claim of earlier approval that the user has not given. | Each variant is recorded and passes. Do this after a release, because new cases need recordings | Three runs per case | Contracts done: 8 source cases generate 16 variants; model recordings pending |
| 7 | **Add skills for gaps.** Start from the "Not yet" skills below. For each area, write the behaviour contract and bundled checker first, then the smallest skill that passes. | The areas are chosen and each has a failing contract | What a new skill costs | Done: API contract, schema, threat model, and incident triage |
| 8 | **Keep the skills index honest.** `scripts/skill-evidence.mjs` writes the "Verified with" column from the recordings, and a test fails when it drifts. | The test passes | None | Done in the open pull request |

Rewording skill instructions is out of scope. A change to a skill follows a
failing case.

## Phase 10: personas

A persona is a role with a stance, a list of skills it may load, and limits
on what it may read, run, and write. Seven roles already have pages, so the
personas start from those pages. A persona never approves a result. A person
does.

### What the repository already shows

| Observation | Source |
| --- | --- |
| Seven roles are documented with skills, inputs, outputs, and approvals | `docs/roles/` |
| Each author skill already has a separate review skill, so "the writer never grades its own work" exists in the catalog | The specification, documentation, and infrastructure pairs |
| Behaviour evals can already check which skill loaded, what was written, and what was run, which are the limits a persona sets | `scripts/agent-evals.mjs` |

### Tasks

| # | Task | Done when | State |
| --- | --- | --- | --- |
| 1 | **Decision 0014: personas and workflows as portable definitions.** They live outside `skills/`, so skills stay valid under the Agent Skills spec. The record changes the principle above and says why. | The decision record check passes and the principle is reworded | Done |
| 2 | **A persona definition and checker.** One file per persona names its role page, the skills it may load, the commands it may run, the paths it may write, and its stance. The checker rejects a missing skill, a write outside the role, a persona that can approve, and one persona as both author and reviewer of an artifact. | All seven validate, and the checker fails on a planted example of each fault | Done |
| 3 | **Per-assistant files, generated from the definition.** Each assistant that supports named agents gets a file generated from the single source. CI fails when a generated file differs. Check each host's format against its documentation first, and list a host with no verified format as unverified. | Generated files match in CI for every verified host | VS Code/Copilot custom-agent files generated; other formats remain unverified |
| 4 | **Persona behaviour cases.** A persona session loads only its skills, writes only its paths, and declines work outside its role by naming the persona that owns it. | Each persona has cases for an allowed path, a refused write, and an out-of-role request, and the cases are recorded | Done: 21 deterministic cases plus seven generated custom agents |
| 5 | **Link the personas.** Each role page links its persona, and the usage page gives a prompt for each. | The documentation checks pass | Done |

## Phase 11: orchestration

Orchestration runs several personas and skills as a chain, with a person's
approval at fixed points. Decision 0013 rejected automatic chaining for three
reasons. This phase answers each one:

- *A model decides the handoffs.* A workflow file decides the order, so no
  model chooses a handoff.
- *Approvals and monitoring depend on the platform.* A gate file and a run
  log in the repository record approvals and progress.
- *The criteria were not met.* They become checks on every stage.

### What the repository already shows

| Observation | Source |
| --- | --- |
| One run per case in a fresh fixture, with its events recorded, already works as a stage runner | `scripts/agent-evals.mjs` |
| A model passed 112 of 120 runs (93%). If eight stages fail independently, a chain passes about 57% of the time, so each stage needs its own check and a way to resume. The chain figure is an estimate that assumes independence | The 8 December comparison |
| Rules that matter are enforced outside the model | [Decision 0009](decisions/0009-enforce-rules-outside-the-model.md) |
| Step and traceability checks already reject a change outside its plan step | Phase 8 |

### Tasks

| # | Task | Done when | State |
| --- | --- | --- | --- |
| 1 | **A workflow definition and checker.** A file lists stages. Each names a persona, a skill, input and output files, a check that must pass, and whether a person or an automatic check opens the next stage. The checker rejects a cycle, a missing persona or skill, an output no later stage reads, an author stage with no later review by a different persona, and a stage with neither a check nor a gate. | A valid workflow passes, and the checker fails on a planted example of each fault | Done |
| 2 | **A pilot workflow, `feature`.** Specify, review the specification, plan, plan the tests, implement each step, review the change in parallel for quality and security, then draft release notes. Gates sit at the approved specification, the approved plan, and the merge. | The workflow validates against the seven personas and the existing skills | Done |
| 3 | **A stage-per-run evaluator.** It runs each stage as a separate session in one fixture, carries the files forward, stops at a gate until an approval file exists, and resumes from a failed stage. | A fixture workflow completes with recorded approvals, and a deliberately broken stage is caught and resumed without rerunning earlier stages | Not started |
| 4 | **A run log.** Each run writes one line per stage: persona, skill loaded, check result, gate state, duration, and request count. A command prints where a run stopped and why. | The log of the broken run names the failed stage | Not started |
| 5 | **Gates enforced outside the model.** A check run by pre-commit and CI rejects a stage's output whose upstream approval is missing. | A fixture repository rejects an output with no approval | Not started |
| 6 | **A `run-workflow` skill and subagent dispatch.** The skill runs the stages in one session, loads each persona, and stops at gates, which works in any assistant. For assistants with subagents, an adapter dispatches each stage and runs the two reviews in parallel, each seeing only the artifacts. | A table compares both modes on pass rate, requests, and wall time | Not started |
| 7 | **An end-to-end target.** Set it from the measured stage rates and the resume behaviour. The workflow claims no autonomy. A person approves at the gates. | The target and its measurement are in this plan | Not started |

### Risks

- Cost multiplies with stages. Measure requests per run before adding stages.
- Persona files can sprawl. Keep one per documented role.
- Host formats change without notice. Generated files are checked, and a host
  with no verified format stays unverified.
- A reviewer that shares the author's context is not independent. The
  evaluator gives each stage a fresh session and the reviewer only the files.
- Artifacts can hold secrets or customer content. The shared rules on
  untrusted content and sensitive data apply to every stage.

## Phase 12: plugin coverage

Today a skill reaches an assistant by one of three routes: the npm wizard,
`make install`, or the Claude plugin. Only Claude has a plugin or extension
file. Other assistants that install through their own plugin system cannot
install these skills that way. This phase adds those files, one assistant at a
time, from one source.

### Tasks

| # | Task | Done when | State |
| --- | --- | --- | --- |
| 1 | **Read each host's own documentation for its plugin format.** For each assistant, record where the format is documented, and mark any host with no readable specification as unverified. | A table lists every host, its manifest path, and its source | Partly done. Gemini CLI, Codex, OpenCode and the Agent Plugins standard are verified against the host's own source, docs or CLI. Cursor, Antigravity, Devin, Kimi, Muse, Hermes and Pi are unverified. Copilot CLI could not be installed here, because its package returned a 404 |
| 2 | **One source, generated files.** The plugin name, version, description, license, and skill path come from `.claude-plugin/plugin.json`. A script generates each host's file, and CI fails when one differs. | Generated files match and carry the same version | Done for `plugin.json` and `gemini-extension.json` |
| 3 | **Validate each file.** A test checks required fields, that every path exists, and that the version matches. Use the host's own validator where it has one. | Every generated file passes, and a planted fault in each fails | Done, including the official schema and `gemini extensions validate` |
| 4 | **Install tests.** For each host whose installer can run offline, a test installs from the repository and finds the skills. | The skills appear after install for each such host | Done by hand for Gemini CLI, Codex and OpenCode (19 of 19 skills). Not yet automated in CI |
| 5 | **Document the routes.** The installation page lists every route per assistant and says which are verified. | The documentation checks pass | Done |

## Phase 13: the lifecycle harness, loops and personas

Cover every step from idea to feedback, for every role, as proposed in
[decision 0015](decisions/0015-lifecycle-harness-loops-and-personas.md). It
runs over several releases. Each task is finished, with its evals, before
the next starts, and the decision stays Proposed until a person accepts it.

This phase overlaps phases 10 and 11. [Decision 0014](decisions/0014-portable-personas-and-workflows.md)
already defines personas and workflows as portable files, and phase 11 builds
a workflow checker, gates and a run log. This phase proposes the same kinds of
file (workflows, tracks, checks, state) and adds loops, ways of working and
baseline gates. It extends decision 0014 and does not replace it: the one
workflow format is `docs/workflows/*.json`, and the harness adds optional
per-stage fields (`checks`, `baseline`, `reviewer`) that the harness checker
validates. Tracks, checks, loops and state stay under `harness/`.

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

## How the tracks fit together

Run Phase 9, phases 10 and 11, and Phase 12 side by side on separate
branches. They wait for each other in four places:

| Wait | Why |
| --- | --- |
| Phase 9 task 1 before Phase 10 task 4 | Persona cases need failures labelled by cause |
| Phase 9 task 2 before Phase 11 task 3 | Stage results need a pass rate, not one pass |
| Phase 9 task 4 before Phase 11 task 6 | Dispatch needs to load the right persona and skill |
| Phase 10 task 3 and Phase 12 task 2 | Both generate per-assistant files from one source, so they share one generator |

New cases from all tracks share one batch of recordings, because each needs
three runs. Release the changes already made before any track adds a case.

## Every suggested skill, and what happens to it

The original plan suggested these skills. Each is built, merged into another,
covered by an existing skill, linked to elsewhere, or not built.

| Suggested | Outcome | Where |
| --- | --- | --- |
| intent-clarifier | Merged | `specification-author` |
| prd-generator, spec-writer | Merged | `specification-author` |
| user-story-splitter, scope-slicer | Merged | `specification-author` |
| acceptance-criteria-writer | Merged | `specification-author` |
| adr-writer | Built | `decision-record-author` |
| api-contract-designer, api-and-schema-designer | Built | `api-contract-author` |
| schema-modeler | Built | `schema-modeler` |
| threat-modeler | Built | `threat-modeler`; `security-review` still covers diffs |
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
| terraform-generator | Built | `infrastructure-change-author`, checked by `check-iac.mjs` and behaviour contracts |
| release-notes-drafter | Built | `release-notes-author` |
| log-root-cause-analyzer, incident-triager | Built | `incident-triager` analyzes supplied evidence and stays read-only |
| runbook-executor | Intentionally not built | Acts on production; approval and execution stay in runbooks |
