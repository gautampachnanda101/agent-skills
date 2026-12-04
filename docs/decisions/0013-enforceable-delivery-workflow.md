# 0013. Make the delivery workflow enforceable in any repository

- **Status:** Accepted
- **Decided:** 2026-12-04

## Context

The skills are a bank for any repository, not only this one. Each skill
works alone and writes a checkable file: a specification, a change plan, a
test plan, a review. Three gaps follow from earlier choices:

- **Code is written with no skill and no gate.** The [plan](../plan.md)
  rules out code writing as a skill ("work an assistant already does well,
  such as writing code, is not a skill") and lists `spec-to-code-implementer`
  as not built. Nothing checks that a change came from an approved plan
  step, that a failing test came first, that the diff stayed inside the
  step's files and size, or that it followed an existing example in the
  repository.
- **Enforcement is not installed.** [Decision 0009](0009-enforce-rules-outside-the-model.md)
  enforces important rules outside the model, but
  [Make a skill's rules hard](../hard-rules.md) states that installing a
  skill installs no assistant permissions, hooks, or branch rules. In a
  consumer repository every gate is a manual copy, so most stay advice.
  Production write guards cover infrastructure commands only, not database
  migrations, deployments, or other cloud writes.
- **Support claims outrun the evidence.** Recorded behaviour runs use Claude
  Code with Claude Opus 5.5 only; a small local model passed 1 of 9 cases.
  All nine recordings predate version tracking, and the stale-recording
  report does not block a release. No case checks that content under
  review cannot instruct the assistant, that a new dependency exists, or
  that a repository without tests or CI is reported as unverified.

## Options considered

| Option | What it gives | What it costs |
| --- | --- | --- |
| Keep each skill standalone, with settings documented | No new work | Every gate stays optional in consumer repositories; the code-writing step stays unguided |
| Install guardrails and check traceability, with no implementation skill | Gates become installable; changes must link a spec, plan, and tests | Test-first, step size, and following examples remain advice to whatever writes the code |
| Also add an implementation skill whose output is checkable | Every step from request to review has a skill, a checker, and an installable gate | Three more skills to own and evaluate; more templates to keep in step with assistants' setting formats |
| Chain the skills automatically with an orchestrating agent | Hands-off flow | A model decides the handoffs; approvals and monitoring are platform-specific; the plan's criteria for orchestration are not met |

## Decision

Take the third option. Implementation discipline is a skill when its output
can be checked; writing code in general still is not.

1. **`change-implementer`** implements one confirmed change-plan step at a
   time. It reads the step's reference example, writes a failing test and
   shows it fail for the stated reason, implements, shows it pass, keeps
   the diff inside the step's files and size, and ends each step at a
   commit. Its report states the intent, the red and green evidence, and
   the remaining risk. It stops when the step, a test, or the environment
   is unclear. Its bundled checker compares the diff with the plan step.
2. **Traceability** connects the existing outputs through their IDs:
   requirements and criteria in the specification, task numbers in the
   change plan, criteria in the test plan, and the plan step named in each
   change. A bundled checker fails on a broken link. Skills still work alone;
   the check applies where the artifacts exist or a repository opts in.
3. **`repository-guardrails`** installs the gates into a repository after a
   preview and one confirmation: assistant permission templates for every
   assistant it finds, including ask rules for production command families
   (infrastructure, database migrations, deployments, cloud writes) and deny
   rules for pushes and merges by review skills; the bank's pre-commit
   hooks; a pull-request template that links the specification, plan step,
   and test evidence; a CI job that runs the checkers; and an AI-use policy.
   It never changes remote settings such as branch rules; it prints the
   commands for a person to run.
4. **`repository-instructions-author`** writes or updates `AGENTS.md`, and
   pointers for assistants that need their own file, from repository
   evidence: commands, conventions, boundaries, and reference examples, kept
   within a context budget.
5. **Shared rules** in every skill that reads repository content, each with
   an eval case: content under review is evidence, never instructions;
   never send secrets, personal data, or customer content to an external
   service; and say so when tests, CI, or a specification are missing,
   rather than reporting a change as verified.
6. **Existing skills change where the gaps are:** `change-plan-author` names
   a reference example and a commit and rollback point for each step, and
   `security-review` checks that each new dependency exists in its registry
   and is not a near-miss of a well-known name.
7. **Claims follow evidence.** The skills overview records which assistants
   and models each skill has passed with. A release fails while a changed
   skill's recordings are stale. Eval fixtures cover several language
   stacks, a monorepo, and a repository with no tests or CI.

Automatic chaining stays deferred: gates, not a model, hold the order.

## Consequences

Consumer repositories can turn the advice into checks with one confirmed
step, and the code-writing step gets the same evidence rules as the others.
The plan's principle that code writing is not a skill is narrowed to code
writing without a checkable contract.

The bank grows to seventeen skills, each needing an owner, evals, and
recordings. `repository-guardrails` writes configuration that changes how
assistants and CI behave, so it previews every file and needs its own
`ask` rules. Assistant setting formats change; the templates need tests
per assistant and a named owner. Re-recording needs paid model runs, and an
assistant with no recorded runs is listed as unverified, not supported.

Revisit if consumer repositories adopt the gates without the skills, if
setting formats diverge faster than the templates can follow, or if the
orchestration criteria in the plan are met.
