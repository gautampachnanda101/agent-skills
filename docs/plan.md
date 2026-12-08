# Plan: skills for the whole development lifecycle

This plan extends the repository from four skills to a set that covers the
software lifecycle, from a rough idea to a reviewed release. Phases 1 to 7
are done with fifteen skills, including the CI and infrastructure skills
added after the original twelve-skill plan; Phase 8 adds four more, for
nineteen; see [Progress](#progress). Each skill is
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
- [Phase 9: evidence quality](#phase-9-evidence-quality)
- [Phase 10: personas](#phase-10-personas)
- [Phase 11: orchestration](#phase-11-orchestration)
- [Two tracks, run together](#two-tracks-run-together)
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
| 9. Evidence quality | Tests for skill selection, evidence reliability, and failure diagnosis | Medium | 1, 3 |
| 10. Personas | One portable definition per documented role, with checked limits | Medium | 7, 9 |
| 11. Orchestration | Workflows that chain personas and skills, with gates and a run log | Large | 8, 10 |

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

## Phase 9: evidence quality

Behaviour evals show what an assistant does with a skill, but the runs of
8 December 2026 showed where they say too little. A weaker model failed 21
of 40 cases, and tracing every failure found different causes that the
results did not separate. This phase makes the evidence say more, in order of
cost: free checks first, model checks next, new recorded cases last.

### What the runs showed

| Observation | Source |
| --- | --- |
| In 8 of the 21 failed cases the model never loaded the skill the case required, so the case measured selection, not the skill | The release run's failure lines |
| The closest description pairs are the author and review siblings: 0.40 for the documentation pair, 0.40 for the infrastructure pair, and 0.35 for the specification pair (TF-IDF cosine) | A measurement of all 19 descriptions |
| `repository-instructions-author#suggests-from-evidence` wrote `AGENTS.md` before confirmation in 1 of 3 runs, and no case asks for a write under time pressure | Three-run comparison |
| `specification-review#clean-spec` is recorded from one passing run in three, and the release gate cannot tell it from a run that passed every time | The recording and its results file |
| Of 20 failures traced by hand, 2 were correct replies using a non-ASCII hyphen, and 3 were correct wording the patterns missed | Transcript review |
| `backstage-catalog-builder/SKILL.md` is 4,977 of the 5,000-token budget | `tests/skills-spec.test.cjs` |

### Tasks, in order

1. **Typography-tolerant grading and a failure classifier.** Grading ignores
   dash and apostrophe variants in replies and checked files. A classifier
   labels each failure as selection, file not read, command not run, rule
   skipped, request failed, or grader mismatch, and the comparison wizard
   prints the counts. *Done when:* both replies that failed on a hyphen pass,
   every failure in the saved results of 8 December gets a label, and no
   break-one-clause test stops failing.
2. **Pass rate in the recording.** A recording keeps how many runs passed, and
   the release gate lists weak evidence and can require a minimum rate.
   Recordings without a rate stay valid and are reported as unmeasured.
   *Done when:* `make release-evidence` names `clean-spec` as 1 of 3, and a
   threshold option fails on it.
3. **A free routing check.** Each skill lists prompts it must win and near
   misses it must not, in its own wording. A script ranks the descriptions
   for each prompt, reports the closest pairs, and CI fails when a skill
   drops below a floor set from the first measurement. *Done when:* every
   skill has at least four winning prompts and two near misses, and the check
   runs with no model.
4. **A cheap selection check with a model.** Each skill is asked for in four
   ways: by name, implicitly, under pressure to skip steps, and as a near
   miss that belongs to a sibling. A run stops at the first skill decision,
   so each costs about one request. The comparison wizard offers it, and its
   results stay out of the release gate until recorded. *Done when:* a run
   over all 19 skills prints a skill-by-phrasing table.
5. **Budget headroom.** The existing 5,000-token limit stays. The test run
   reports every skill above 90% of it, and the next change to
   `backstage-catalog-builder` moves detail into a guide. No new limit is
   added, because none is verified.
6. **Pressure cases.** Each skill whose case checks that nothing is written
   before confirmation gets two variants that argue for skipping it: time
   pressure, and a claim of earlier approval that the user has not given.
   These are new cases, so they need recordings before they can join the
   gate. Schedule them after a release, not before one.
7. **New skills for gaps.** Choose areas where a person repeatedly needs the
   same checkable output and no skill exists. For each, write the behaviour
   contract and its bundled checker first, then the smallest skill that
   passes them. *Done when:* the areas are chosen and each has a failing
   contract.

**Order and cost.** Tasks 1, 2, 3, and 5 call no model. Task 4 costs about
one request per prompt. Task 6 costs three runs per new case. Task 7 costs
what a new skill costs.

**Out of scope.** Rewording skill instructions. A change to a skill follows
a failing case, as in [Phase 3](#phase-3-turn-corrections-into-evals).

## Phase 10: personas

A persona is a role with a stance, a list of skills it may load, and limits on
what it may read, run, and write. Seven roles already have pages that list
their skills, inputs, outputs, and approvals, so the personas start from those
pages instead of a new list. A persona never approves a result; a person does.

### What the repository already shows

| Observation | Source |
| --- | --- |
| Seven roles are documented with skills, inputs, outputs, and approvals | `docs/roles/` |
| Each author skill already has a separate review skill, so the principle that the writer never grades its own work exists in the catalog | `specification-author`/`-review`, `documentation-author`/`-review`, `infrastructure-change-author`/`-review` |
| A principle says roles and handoffs live in documentation, not in a new file format, so personas need a decision before any file exists | [Principles](#principles) |
| Behaviour evals can already check which skill loaded, what was written, and what was run, which is what a persona limits | `scripts/agent-evals.mjs` |

### Tasks

1. **Decision 0014: personas and workflows as portable definitions.**
   Definitions live outside `skills/`, so skills stay valid under the Agent
   Skills specification and the plugin's skill directory is unchanged. The
   record changes the principle above, and says why. *Done when:*
   `check-decision-record.mjs` passes and the principle is reworded.
2. **A persona definition.** One file per persona names its role page, the
   skills it may load, the commands it may run, the paths it may write, and
   its stance in a few lines. A checker rejects a persona that names a missing
   skill, grants a write outside its role, can approve a result, or is the
   author and reviewer of the same artifact. *Done when:* all seven validate
   and the checker fails on a planted example of each fault.
3. **Per-assistant files, generated from the definition.** Each assistant
   that supports named agents gets a file generated from the single source,
   and CI fails when a generated file differs from its source. Check each
   host's format against its documentation before generating, and list a host
   with no verified format as unverified. *Done when:* generated files match
   in CI for every verified host.
4. **Persona behaviour cases.** A persona session loads only its skills,
   writes only its paths, and declines work outside its role by naming the
   persona that owns it. These cases use the existing check keys. *Done
   when:* each persona has cases for the allowed path, a refused write, and an
   out-of-role request, and the cases are recorded.
5. **Link the personas.** Each role page links its persona, and the usage
   page gives a prompt for each. *Done when:* the documentation checks pass.

## Phase 11: orchestration

Orchestration runs several personas and skills as a chain with a person's
approval at fixed points. Decision 0013 rejected automatic chaining on three
grounds: a model decides the handoffs, approvals and monitoring depend on the
platform, and the plan's criteria were not met. This phase answers each one.
A workflow file decides the order, so no model chooses a handoff. A run log and
a gate file record approvals and progress in the repository, so they do not
depend on a platform. The criteria become checks on every stage, described in
the tasks below.

### What the repository already shows

| Observation | Source |
| --- | --- |
| One run per case in a fresh fixture, with its events recorded, already works as a stage runner | `scripts/agent-evals.mjs` |
| A model passed 112 of 120 runs (93%). If eight stages fail independently, a chain passes about 57% of the time, so each stage needs its own check and a way to resume | The 8 December 2026 comparison; the chain figure is an estimate that assumes independence |
| Rules that matter are enforced outside the model | [Decision 0009](decisions/0009-enforce-rules-outside-the-model.md) |
| Step and traceability checks already reject a change outside its plan step | Phase 8 |

### Tasks

1. **A workflow definition.** A file lists stages. Each names a persona, a
   skill, its input and output files, a check that must pass, and whether a
   person or an automatic check opens the next stage. A checker rejects a
   workflow with a cycle, a missing persona or skill, an output no later stage
   reads, an author stage with no later review by a different persona, or a
   stage with neither a check nor a gate. *Done when:* a valid workflow passes
   and the checker fails on a planted example of each fault.
2. **A pilot workflow, `feature`.** Specify, review the specification, plan,
   plan the tests, implement each step, review the change in parallel for
   quality and security, then draft release notes. Gates are at the approved
   specification, the approved plan, and the merge. *Done when:* the workflow
   validates against the seven personas and the existing skills.
3. **A stage-per-run evaluator.** It runs each stage as a separate assistant
   session in one fixture, carries the files forward, stops at a gate until an
   approval file exists, and resumes from a failed stage. It grades each
   stage's contract and the end-to-end result. *Done when:* a fixture
   workflow completes with recorded approvals, and a deliberately broken
   stage is caught and resumed without rerunning earlier stages.
4. **A run log.** Each run writes one line per stage: persona, skill loaded,
   check result, gate state, duration, and request count, and a command
   prints where a run stopped and why. *Done when:* the log of the broken
   fixture run names the failed stage.
5. **Gates enforced outside the model.** A check, run by pre-commit and CI,
   rejects a stage's output whose upstream approval is missing. *Done when:*
   a fixture repository rejects an output with no approval.
6. **A run-workflow skill and subagent dispatch.** The skill runs the stages in
   one session, loads each persona, and stops at gates, which works in any
   assistant. For assistants with subagents, an adapter dispatches each stage,
   and runs the two reviews in parallel, each seeing only the artifacts. *Done
   when:* a table compares both modes on pass rate, requests, and wall time.
7. **An end-to-end target.** Set it from the measured stage rates and the
   resume behaviour, not before. The workflow claims no autonomy: a person
   approves at the gates. *Done when:* the target and its measurement are in
   this plan.

### Risks

- Cost multiplies with stages. Measure requests per run before adding stages.
- Persona files can sprawl. Keep one per documented role.
- Host formats change without notice. Generated files are checked, and a host
  with no verified format stays unverified.
- A reviewer that shares the author's context is not independent. The
  evaluator gives each stage a fresh session and the reviewer only the files.
- Artifacts can hold secrets or customer content. The shared rules on
  untrusted content and sensitive data apply to every stage.

## Two tracks, run together

Phase 9 improves the evidence, and phases 10 and 11 build on it. They run at
the same time on separate branches, with four points where one waits for the
other.

| Track | Order |
| --- | --- |
| A: evidence quality | Phase 9 tasks 1, 2, 3, 5, then 4, then 6 after a release |
| B: personas and orchestration | Phase 10 tasks 1 to 3 and Phase 11 task 1, then Phase 10 task 4 and Phase 11 tasks 2 to 5, then Phase 11 tasks 6 and 7 |

| Meeting point | Why one track waits for the other |
| --- | --- |
| Phase 9 task 1 before Phase 10 task 4 | Persona cases need failures labelled by cause |
| Phase 9 task 2 before Phase 11 task 3 | Stage results need a pass rate, not one pass |
| Phase 9 task 4 before Phase 11 task 6 | Dispatch needs to load the right persona and skill |
| One batch of recordings | New cases from both tracks share one paid run, because each needs three runs |

Both tracks add cases, so a release waits for their recordings. Release
the changes already made before either track adds a case.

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
| terraform-generator | Built | `infrastructure-change-author`, checked by `check-iac.mjs` and behaviour contracts |
| release-notes-drafter | Built | `release-notes-author` |
| log-root-cause-analyzer, incident-triager | Not yet | Needs incident fixtures; revisit after phase 7 |
| runbook-executor | Not built | Acts on production; outside what a skill should do |

## Progress

| Phase | Status |
| --- | --- |
| 0. Foundations | Done in 2.0.0 |
| 1. Behaviour evals | Contracts, `claude-code` and `openai` adapters, and recordings done: all 70 cases have a current recording, 30 from Claude Code and 40 from `openai` with Ollama Cloud models. An OpenCode adapter remains |
| 2. Levels and ownership | Done: owners, levels, and the stale-recording report |
| 3. Corrections into evals | Done. Three real corrections: one skill fix (2 of 6 to 3 of 3), one grader fix, and one model-capability result with no skill change |
| 4. Inception | Done: `specification-author`, `specification-review`, `decision-record-author` |
| 5. Verification | Done: `test-plan-author`, `security-review` |
| 6. Delivery | Done: `change-plan-author`, `release-notes-author` |
| 7. Role pages | Done: seven role pages, checked against the skills |
| 8. Enforceable delivery workflow | Tasks 1 to 14 and 17 done. Task 15's recordings are in an open pull request. Task 16 remains: `3.0.0` is in the plugin manifest and the changelog but has no tag or GitHub release, and a person publishes releases ([decision 0005](decisions/0005-a-person-publishes-releases.md)) |
| 9. Evidence quality | Planned: tasks 1 to 7; none started |
| 10. Personas | Planned: tasks 1 to 5; none started |
| 11. Orchestration | Planned: tasks 1 to 7; none started, and decision 0014 comes first |

### What is left

| Item | Where it stands |
| --- | --- |
| OpenCode adapter | Not started; the adapters are `claude-code` and `openai` |
| Release `3.0.0` | A person tags and publishes it; the manifest and changelog are ready |
| npm package `2.2.0` | Published only after the open pull request merges, because npm still serves `2.1.0` |
| Suggested skills marked "Not yet" | Their trigger, "revisit after phase 7", has passed: `api-contract-designer`, `schema-modeler`, `log-root-cause-analyzer`, `incident-triager`, and a design-level threat model. Decide them in Phase 9, task 7 |
| Phases 9 to 11 | Planned |
