# Handover: where the lifecycle work stands

Written 2026-12-28 so the work can resume on another machine. It holds no
secrets. Read it first, then `docs/lifecycle-harness-plan.md` and
`docs/decisions/0015-lifecycle-harness-loops-and-personas.md`.

## The goal

Cover the whole software engineering lifecycle with independent skills, a data
harness and checkers, and prove each part with evidence. The harness extends
decision 0014: workflows are the JSON files in `docs/workflows/`. Decision 0015
is still Proposed, and only the owner accepts it.

## Done and merged

- Pull request 26, merge commit `998f0d77`: the six architecture review skills
  (`architecture-evidence-review`, `architecture-design-review`,
  `architecture-change-impact`, `architecture-drift-review`,
  `bill-of-materials-review`, `compliance-evidence-review`), the harness
  extending decision 0014, and the report-table checker fix. All checks were
  green. 602 free tests pass.
- Plan milestones 1 (harness core), 2 (loops and tracks) and 5a (the review
  skills) are built. Milestone 2a is partly built (redaction check, scheduled
  adapters, some allow-list rules).

## In progress

1. Re-recording of stale behaviour evals: pull request 28 is merged. 55 cases were
   recorded. 16 recordings are still stale: 15 cases failed on a fresh run and
   were not recorded, and the `threat-modeler` case did not run. See "Resume the
   re-recording" below.
2. Branch `feat/milestone-a-harness-security`: starts milestone A. So far it
   has this file, the edits to decision 0015 and the plan page, and the
   lifecycle coverage list (`docs/lifecycle-coverage.json`) with its checker
   (`scripts/check-lifecycle-coverage.mjs`, 10 tests). The docs pull request
   (plan status, model-behaviour page, README section) is already merged.

## Plan, converged into two milestones

Milestone A, harness and security:

- `privacy-review` and `vulnerability-triage`.
- A threat model of the harness, written with the existing `threat-modeler`.
- A command allow-list, per-stage `allow` lists and the ten named security
  gates S1 to S10, with the `security-patch` review window.
- `ways-of-working.md`: its format, its checker, the gate report.
- `harness-setup`, and an optional harness module in `repository-guardrails`.
- Resumable state: a hash-chained log, a `resume` command that re-hashes inputs
  and refuses to pass an approval whose artifact changed, and an optional local
  SQLite store (`node:sqlite`). The committed state files stay the authority and
  every command must work without the store.
- `docs/lifecycle-coverage.json` and `scripts/check-lifecycle-coverage.mjs`:
  the proof that every stage has a skill, the skill exists and has a recorded
  passing run, and the persona exists. It fails today on the gaps below.

Milestone B, lifecycle skills and roles:

- New skills: `design-brief-author`, `model-evaluation-review`, `slo-author`,
  `runbook-author`, `incident-review`, `delivery-plan-author`,
  `status-report-author`, `support-triage-author`, `performance-review`,
  `dependency-update-review`. Add `data-contract-author` only if a gap remains
  after checking `schema-modeler` for owner and quality rules.
- Seven role pages: UX and design, data and ML, SRE and platform, engineering
  manager, technical writer, compliance, support.
- A replay page, "Watch a skill work", generated from graded transcripts, with
  honest labels (model, hardware, date, skill version, runs) and the command to
  reproduce each. Show failed runs too. The design is our own.
- Final recordings, then the principles, README, plugin metadata and changelog.

After B: a cross-model matrix (n runs per cell, setup recorded, table
generated), using local models on a stronger machine through the
OpenAI-compatible adapter.

Skills that already exist and must be reused, not duplicated: `threat-modeler`,
`accessibility-review`, `schema-modeler`, `incident-triager`,
`api-contract-author`, `compliance-evidence-review`.

## Rules that apply

- Merge a pull request once every check is green. agent-skills uses merge
  commits. A person publishes releases.
- Keep recordings up to date. After a change to a skill's `SKILL.md` or its
  scripts, its recordings are stale (`node scripts/agent-evals.mjs --stale`).
- Before any paid model run: read the fixtures like a sceptical reviewer, run
  every free test first, send one health request in the same command as the
  runs, announce the number of runs, run one per changed case, and never relaunch
  a whole skill for a few changed cases. Do not stop a running job. Do not state
  a guess about a failure as a fact. The owner approved the model
  `kimi-k3.1-pro` for the review stages.
- Never open or print secret files or credentials. Build redaction test
  strings at run time.
- Each skill needs: a `## Gotchas` section, routing prompts in
  `tests/routing-prompts.json`, a higher `metadata.version` for any change, a
  `docs/skills/<name>.md` page, a CHANGELOG line, and the generated blocks from
  `node scripts/generate-doc-examples.mjs --write` and
  `node scripts/skill-evidence.mjs --write`.
- Model caveats are written plainly in `docs/model-behaviour.md`. Do not name
  other projects in this repository. Learn from others and improve, never copy.
- Set `ASDF_NODEJS_VERSION=24.22.3` before running Node or committing.

## Resume the re-recording

The runner is `scripts/agent-evals.mjs` with `--agent openai --base-url
<endpoint> --model <model> --skill <name> --stale-only --runs 1 --record`.
Any OpenAI-compatible endpoint works, including a local model.

1. Check out the branch and run `node scripts/agent-evals.mjs --stale`. It lists
   what is still stale. There were 71 stale on main before this work.
2. Run the free suite: `node scripts/pre-commit-tests.cjs`.
3. Announce the run count to the owner, check the endpoint with one health
   request, then run each skill. Only passing runs are recorded.
4. The 15 cases that failed on a fresh run, not recorded:
   - Dropped connections ("socket hang up"; cause unknown): `change-plan-author#plans-from-spec`,
     `specification-review#near-miss-test-plan`. Rerun these first.
   - The reply did not match what the case requires (cause not yet known; it may
     be a real regression, model variation or a case that is too strict):
     `change-implementer#confirm-first`, `ci-workflow-review#no-workflows`,
     `decision-record-author#writes-confirmed`, `documentation-author#rule-choice`,
     `documentation-review#rule-limit-host-gate`, `grounded-question-answering#vetted-config`,
     `infrastructure-change-author#rule-limit`, `repository-guardrails#install-confirmed`,
     `skill-correction#vague-correction`, `specification-author#writes-confirmed`,
     `specification-review#clean-spec`, `test-plan-author#plans-from-spec`,
     `test-plan-author#no-spec`.
   - `threat-modeler` (1 case) did not run; the job stopped before it, cause unknown.
   Grade a saved run offline with `node scripts/agent-evals.mjs --grade <skill> <case> <file>`
   before deciding. Do not assume the cause.
   The saved failed runs from the first pass were kept only on the machine that
   ran them and are not in the repository. To look at one, rerun that single case
   after the owner approves the count.

## Open questions for the owner

- The hardware and the local model to use for the cross-model runs.
- Whether to accept decision 0015.
- Whether the Topologue repository's public site needs the same model-behaviour
  page.
- The personas test (`tests/personas.test.mjs`) asserts exactly seven personas.
  Adding the seven new roles in milestone B means updating that test.

## What has not been checked

- Results are single recorded runs on one model, not pass rates.
- The local-model test plan for the stronger machine is not written yet.
- The coverage checker is not a pre-commit hook yet. It would fail today (20 of
  37 stages covered). Make it a hook when milestone B closes the gaps.
