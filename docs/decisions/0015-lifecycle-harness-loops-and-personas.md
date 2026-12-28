# 0015. Cover the whole lifecycle with a harness, loops and more personas

- **Status:** Proposed
- **Decided:** 2026-12-26

## Context

Facts a newcomer can check:

- The bank has 18 skills and seven role pages (product, architect, developer, QA, security, operations, skill owner). They cover specification, planning, implementation, review, testing, documentation, release notes, CI and infrastructure review, and cataloguing.
- [The plan](../plan.md) defers multi-agent orchestration until the skills in phases 4 to 6 pass three behaviour runs in three and people use two or more of them together often enough that the handoff is the slowest part. [Decision 0013](0013-enforceable-delivery-workflow.md) rejected an orchestrating agent for the same reason.
- Several lifecycle jobs are listed as "Not yet" or "Not built" in the plan: API and schema design, a design-level threat model, incident triage and root cause, and anything that acts on production.
- No skill covers design and accessibility, data and machine learning, reliability targets, delivery planning, compliance evidence, or support triage. No file says which skills run in what order, what scope of work needs which, or where the state of a piece of work is kept.
- The project owner asked on 2026-12-26 for a harness, loops, the full lifecycle and all personas. This decision records how, and which of the plan's earlier safeguards stay.

## Options considered

| Option | What it gives | What it costs |
| --- | --- | --- |
| Keep single skills only | No new work | No way to run the lifecycle, resume work or repeat a check; the personas and loops stay prose |
| Harness as data and checkers, run by the assistant | Portable; every rule can be enforced outside the model; no second product to release | Resuming and gating depend on the assistant reading and writing a state file; the checkers must catch a skipped gate |
| A harness engine (a command that holds state and decides the next skill) | Strongest guarantees and a better resume | A second product to build, test and release; a model-free decision of what runs next that this bank has not yet evidence for |
| Data first, engine only if people hit its limits | Gets the value early and keeps the engine choice open | Two phases of work |

## Decision

Take the fourth option, and build in this order. Every part follows the bank's principles: useful alone, one job with a checkable output, a person approves each result, the writer never grades its own work, and nothing ships without evals.

1. **A harness made of data and checkers.** A `harness/` folder holds:
   - *workflows*: not a new format. The harness extends [decision 0014](0014-portable-personas-and-workflows.md): its `docs/workflows/*.json` files stay the one definition, and a stage may add `checks`, `baseline` and `reviewer`, which the harness checker validates after main's workflow checker;
   - *tracks*: small files that set how much of a workflow runs (for example `bugfix`, `feature`, `new-product`, `security-patch`, `infrastructure`) and which gates stay on;
   - *checks*: one file for each checker, naming its command, its severity and when it runs, so a stage cannot pass on the model's word alone;
   - *state*: a committed file for each piece of work that records the track, the stage, the approvals and a short audit log, so work can stop and resume. A bundled checker fails when a gate was skipped or an approval has no author.
   Every skill still works alone with no harness.
2. **Four kinds of loop, each bounded.** A loop has a round limit, a stop condition a script can test, and an escalation to a person. It never acts on production ([decision 0010](0010-production-changes-go-through-reviewed-code.md)).
   - *Fix until the check passes:* implement, run the checker, fix, repeat. It stops at the limit or when the same failure repeats twice.
   - *Review and revise:* a separate reviewer skill grades the author's output against the specification, and the author revises. The author never grades.
   - *Lifecycle:* what operations and support learn becomes a new request that links back to the work it came from.
   - *Scheduled:* a recurring read-only check (dependencies, compliance evidence, stale documents) run by the assistant's scheduler or by CI. It reports and never writes unless a person approves.
3. **The rest of the lifecycle, as skills with checkers.** Each new skill is one job with an output a grader can test, and ships reply evals, behaviour evals, fixtures and an owner. The candidates, in the order people are likely to use them, are in [phase 9 of the plan](../plan.md#phase-9-the-lifecycle-harness-loops-and-personas). Jobs that act on production stay out ([decision 0010](0010-production-changes-go-through-reviewed-code.md)).
4. **Security of the harness.** The harness runs commands, keeps records and reads outside text, so it gets a threat model, an allow-list for check commands, a redaction check on its records, a declared allowance for what each stage may read, write and run, and CODEOWNERS review for any change under `harness/`. Three security skills join the new ones: `threat-model-author`, `privacy-review` and `vulnerability-triage`.
5. **Each team sets its own ways of working, above a fixed baseline.** A `ways-of-working.md` file records how tracks are chosen, where state lives, who approves each gate and which checks are required. Ten named security gates (threat model, security review, dependencies and supply chain, secrets and personal data, CI and infrastructure review, privacy review, vulnerability triage, production changes through reviewed code, review of the harness itself, and the merge gate) apply to every track, including the fast one, and an accepted risk never covers secrets, production writes or the merge. A fast security patch must be reviewed within a window set by its severity and impact, with a ceiling of five working days. A baseline of software engineering gates (local validation, full CI, tests first, small planned changes, independent review, security stages, no secrets, documentation, changelog and version, and a person merging) cannot be removed by any track or team file. The harness is installed either through `repository-guardrails` or through its own `harness-setup` skill, and the scheduled loop is one read-only command that any scheduler can call, with adapters for CI, an operating system timer and any assistant, none of them preferred. All baseline gates apply to every repository now. A gate can be relaxed later only through an accepted decision record that cites a gate report from the harness, is scoped to one gate and one repository, and expires.
6. **Independent skills that pair with Topologue, not copies of it.** Topologue keeps its own six skills, which operate its program. This bank adds review skills with a different purpose (judge, decide, record), under the `architecture-` family prefix, that read its files and reports as evidence but never require it.
7. **Seven more role pages:** UX and design, data and machine learning, SRE and platform, engineering manager, technical writer, compliance, and support. Each lists the skills it uses, what they read and write, and what a person in that role approves.
8. **State can be paused and resumed, and kept in an optional local store.** The committed state file stays the authority, so every checker works with no database. Each log entry carries the hash of the one before it, so an edited or deleted entry can be detected. A `resume` command re-hashes the inputs and artifacts the paused stage used, says what changed while it was paused, and refuses to continue past an approval whose artifact has changed. An optional SQLite file, local, ignored by git and rebuilt from the state files, lets people query runs and results. It uses the `node:sqlite` module that ships with Node, which is still marked experimental, so the harness must fall back to plain files when it is missing.
9. **Evidence across models.** A matrix runs each case on several models, hosted and local, through the existing OpenAI-compatible adapter. Each cell records how many of n runs passed, with n always shown, and records the model, endpoint, settings, hardware and skill version, so a result can be repeated and a stale one found. The results page is generated from the stored results. Local runs cost nothing; each hosted batch needs its run count approved first.
10. **Coverage of the lifecycle is a check, not a claim.** `docs/lifecycle-coverage.json` lists every stage with its skill, its approving persona and its check, and `scripts/check-lifecycle-coverage.mjs` fails when a stage has no skill, a named skill is missing, a skill has no recorded passing run, or a persona does not exist. The docs page is generated from the same file.
11. **An engine is a separate decision.** Add one only if the data harness shows a limit that data and checkers cannot fix, and record it as a new decision.

## Consequences

- Orchestration is no longer deferred. The plan's two revisit criteria are replaced by a smaller promise: the harness adds nothing a single skill depends on, and it is released only with its checkers and evals.
- The bank grows by thirteen new skills and seven role pages, after reusing the skills it already has (`threat-modeler`, `accessibility-review`, `schema-modeler`, `incident-triager`, `api-contract-author` and `compliance-evidence-review`). The thirteen are `design-brief-author`, `privacy-review`, `vulnerability-triage`, `model-evaluation-review`, `slo-author`, `runbook-author`, `incident-review`, `delivery-plan-author`, `status-report-author`, `support-triage-author`, `harness-setup`, `performance-review` and `dependency-update-review`. Each needs an owner, a CODEOWNERS line, evals and a changelog entry, so the work is large and runs over several releases.
- Behaviour recordings for the new skills need paid model runs. Until they exist the skills are listed as unverified.
- State in a committed file can be edited by hand, so the checker, not the model, decides whether a gate was passed.
- Results on one model do not show how another model behaves. Until the cross-model matrix exists, the docs say so plainly ([what to expect from the model](../model-behaviour.md)).

The full plan, with file formats, checkers, loop rules, skill contracts, milestones and what the owner must provide, is in [the implementation plan](../lifecycle-harness-plan.md).

## Revisit

Revisit if the state file is skipped or forged in practice, if loops reach their round limit more than they succeed, if people ask for the harness to decide the next skill for them, if the local store ever disagrees with the state files, or if cross-model results show that a skill passes on one model and fails on most others.
