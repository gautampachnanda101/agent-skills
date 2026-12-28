# Implementation plan: the lifecycle harness, loops and personas

This page is the full plan behind
[decision 0015](decisions/0015-lifecycle-harness-loops-and-personas.md) and
[phase 9 of the plan](plan.md#phase-9-the-lifecycle-harness-loops-and-personas).
It says what will be built, in what order, how each part is proved to work,
and what the owner must provide. It is for the person who accepts the
decision and for whoever builds it. Part of it is built; decision 0015 is
still Proposed.

**Status.** Built: milestone 1 (harness core), milestone 2 (the four loops and
the other tracks), milestone 5a (the six review skills that pair with
Topologue, which includes `compliance-evidence-review` from milestone 4), and
part of milestone 2a (the redaction check, scheduled-check adapters and the
allow-list rules in `check-harness`). Not built: milestones 3, 4 (apart from
`compliance-evidence-review`), 5 and 6, so none of the new lifecycle skills
(`slo-author`, `runbook-author`, `incident-review`, `threat-model-author` and
the rest), the SRE, UX, data, technical writer and other new role pages, or
`ways-of-working.md`.

Contents:

- [What you get](#what-you-get)
- [What is not in scope](#what-is-not-in-scope)
- [How a run works](#how-a-run-works)
- [Ways of working: each team sets its own](#ways-of-working-each-team-sets-its-own)
- [The baseline gates no track can remove](#the-baseline-gates-no-track-can-remove)
- [The security gates no track can skip](#the-security-gates-no-track-can-skip)
- [The fast track and its review window](#the-fast-track-and-its-review-window)
- [Installing the harness](#installing-the-harness)
- [Working with Topologue, without copying it](#working-with-topologue-without-copying-it)
- [Security of the harness](#security-of-the-harness)
- [The harness files](#the-harness-files)
- [The checkers](#the-checkers)
- [The four loops](#the-four-loops)
- [The lifecycle, stage by stage](#the-lifecycle-stage-by-stage)
- [The new skills](#the-new-skills)
- [The new role pages](#the-new-role-pages)
- [Definition of done for every part](#definition-of-done-for-every-part)
- [Milestones and releases](#milestones-and-releases)
- [How it is tested](#how-it-is-tested)
- [What the owner must provide](#what-the-owner-must-provide)
- [Risks](#risks)
- [Decisions made](#decisions-made)

## What you get

After the last milestone, in any repository that installs the bank:

- A request can be taken from idea to feedback as a **workflow**: an ordered
  list of stages, each naming the skill that does it, what it needs, what it
  produces, whether a person must approve it, and the check that must pass.
- A **track** sets how much of a workflow runs. A one-line bug fix does not
  go through product discovery.
- A committed **state file** records where the work is, who approved each
  gate and what ran, so work can stop and resume on another day or in
  another assistant.
- **Checks** are declared as files, and a checker, not the model, decides
  whether a stage passed.
- Four bounded **loops**: fix until the check passes, review and revise,
  feedback into a new request, and scheduled read-only checks.
- Fifteen new skills and seven new role pages, so every persona in the
  lifecycle has skills to use and a page that says what they approve.
- Every skill still works alone, with no harness installed.

## What is not in scope

- An engine, a command that decides the next skill. That is a separate
  decision (0015) and only if the data harness shows a limit.
- Anything that acts on production. Runbooks are written and reviewed, never
  run. Loops never write to production, with or without approval
  ([decision 0010](decisions/0010-production-changes-go-through-reviewed-code.md)).
- Hosting, dashboards or a service. The harness is files and scripts in the
  repository.
- Assistant-specific features. Everything must work in any assistant that
  can read files and run a command, as the bank's principles require.

## How a run works

1. A person asks for work. The assistant chooses a **track** from the
   request and says which; the person confirms or changes it.
2. The harness creates a **state file** for the work from the chosen
   workflow and track. It lists every stage and marks the ones the track
   skips.
3. For each stage in order, the assistant runs the named skill, which writes
   its checkable output (a specification, a plan, a test, a review).
4. The stage's **check** runs. If it fails, the stage stays open and the
   assistant fixes it (the fix loop) or stops and asks.
5. If the stage has a gate, the assistant stops and shows what needs
   approval. Only a person's message approves; the state file records who,
   when and what they approved.
6. The assistant updates the state file, then moves to the next stage.
7. At any point the work can stop. A later session reads the state file and
   continues from the first open stage.
8. The **state checker** runs in CI and in pre-commit. It fails when a gate
   is marked passed without an approval, an approval has no author, a stage
   ran out of order, or the state file does not match the artifacts on disk.

The model reads and writes the state file, so a model that wants to skip a
gate could edit it. That is why step 8 exists: the checker, running outside
the model, is the judge.

## Ways of working: each team sets its own

How a team works differs, so the harness does not fix it. Each repository
has one file, `harness/ways-of-working.md`, written with the team when the
harness is installed and changed only by a pull request. The setup skill
reads the repository first (branches, CI, hooks, existing conventions),
suggests a value for each setting with its evidence, and writes nothing the
team has not confirmed.

| Setting | What the team chooses | Default if the team has no preference |
| --- | --- | --- |
| Choosing a track | The assistant proposes and a person confirms; always ask; or a fixed track for a repository | The assistant proposes and a person confirms |
| Where state lives | Beside the work (for example `work/<name>/`), or one folder for the repository | Beside the work |
| Who approves each gate | A role or named people for every gate | The code owners of the files the stage changes |
| Extra gates | Gates added on top of the baseline below | None |
| Local validation | The commands that must pass before a commit or push | Read from the repository's hooks, scripts and CI |
| Full CI | Which checks are required before merge | Read from the repository's branch rules and workflows |
| Branches, commits, versions | Naming, commit style, changelog and version rules | Read from the repository |
| Review window after a fast track | Windows for each severity and impact, shorter than or equal to the ceiling | The matrix in [the fast track](#the-fast-track-and-its-review-window) |
| Scheduled checks | Which scheduled loops run, how often, and by CI, an operating system timer or an assistant scheduler | None until chosen |
| Round limits | Limits for the fix and review loops | Three and two |

`check-harness.mjs` validates this file like any other harness file, and
every other check reads its settings from it. A team can add to the baseline
below. It can never remove from it.

## The baseline gates no track can remove

These are the software engineering practices every piece of work must pass
through, whatever its track. The baseline applies to every repository, including a one-person one: the
owner decided that no baseline gate is too strict for a small team. A track may shorten stages that are not on
this list. A track or a ways-of-working file that removes one is rejected
by `check-harness.mjs`.

| Baseline gate | What must be true | How it is checked |
| --- | --- | --- |
| Local validation | The repository's own checks pass on the author's machine: format, lint, type check, unit tests and hooks | The commands listed in the ways-of-working file run in pre-commit and in the state checker |
| Full CI | Every required check in CI is green on the final commit, not only the checks that were convenient | The state checker reads the CI result for the commit and fails if a required check is missing or not green |
| Tests first | A failing test came before the change, and the change passes it | `change-implementer`'s evidence and its step checker |
| Small, planned changes | Each change maps to an approved plan step and stays inside its files and size | `check-step.mjs` and `check-traceability.mjs` |
| Independent review | Someone other than the author reviews, and no blocking finding is open | The review loop and the state checker |
| Security gates | Every gate in [the security gates list](#the-security-gates-no-track-can-skip) | Their checkers; no track may skip or narrow them |
| No secrets or personal data | None in the change, the state file or the logs | The repository's secret scan plus the redaction check |
| Documentation | Docs and user-facing text change with the code | `documentation-review` and the repository's doc checks |
| Changelog and version | Updated where the repository requires them | `check-versions.mjs` or the repository's own check |
| A person merges | A named person approves the merge; the assistant never merges | The merge gate and the assistant permission settings |

A baseline gate marked passed with no evidence fails the state check, so a
gate cannot be skipped by saying it passed.

### Relaxing a baseline gate later, on evidence

All ten gates apply now. The owner expects to relax some later if the
evidence shows a gate costs more than it protects, so the design includes
the way to do that. It is deliberately slower than skipping a gate.

- **Evidence comes from the harness itself.** `scripts/report-gates.mjs`
  reads the state files and reports, for each gate: how often it ran, how
  often it failed, how often a failure was a real defect and how long it took.
  Without a report, a relaxation has no support.
- **A relaxation is a decision record.** It names the gate, what changes
  (for example a shorter independent-review rule for a repository with one
  contributor), the evidence from the report, an expiry date and who accepted
  it. `check-harness.mjs` accepts a relaxation only if the record exists and is
  Accepted, cites a gate report, has an expiry and is signed by the code
  owner. A relaxation with no record, no evidence or an expired date fails.
- **Relaxations are scoped and expire.** One gate, one repository, one track,
  with an end date. At the end date the gate returns unless the record is
  renewed with a new report.
- **Some things cannot be relaxed.** The security gates S4 (secrets and
  personal data), S8 (production through reviewed code) and S10 (the merge
  gate) never accept a relaxation. The other security gates accept only an
  expiring accepted risk, as above, never a standing relaxation.
- **The format is ready now.** The relaxation record template, the report
  script and the checker rule are part of milestone 1, so the first
  relaxation, if ever, needs no new design.

## The security gates no track can skip

Security is not one gate. These are named so that a track, a team file or an
assistant cannot drop one by leaving it out. Some apply to every change
(always). Others apply when the change touches something specific
(triggered). The trigger is decided by a script from the changed files, not
by the assistant, and a track cannot narrow a trigger.

| Gate | Applies | What must be true | Checked by |
| --- | --- | --- | --- |
| S1. Threat model | Triggered: a new design, a new trust boundary, a new entry point or a new store of data | A threat model exists and is current; every threat has a mitigation or an owned, accepted risk | `threat-model-author`'s checker |
| S2. Security review of the change | Always | `security-review` ran on the final diff, by someone other than the author, with no blocking finding open | The review format check and the state checker |
| S3. Dependencies and supply chain | Triggered: a dependency, lock file, build file or container image changes | Each new dependency exists in its registry and is not a near-miss of a well-known name; licences and known vulnerabilities meet the team's policy | `check-dependencies.mjs` and `vulnerability-triage` |
| S4. Secrets and personal data | Always | No secret or personal data in the change, the state file, the logs or the feedback items | The repository's secret scan and the redaction check |
| S5. CI and infrastructure review | Triggered: a workflow, pipeline, infrastructure-as-code or deployment file changes | `ci-workflow-review` or `infrastructure-change-review` ran with no blocking finding | Their review format checks |
| S6. Privacy review | Triggered: a personal-data field is added, changed or shared | `privacy-review` ran; every field has a purpose, a basis and a retention | `privacy-review`'s checker |
| S7. Vulnerability triage before release | Triggered: a release | Every open finding has a severity, an exploitability note, an owner and a deadline; none is silently dropped | `vulnerability-triage`'s checker |
| S8. Production changes through reviewed code | Always | No stage, loop or assistant writes to production directly; changes reach it only through reviewed code ([decision 0010](decisions/0010-production-changes-go-through-reviewed-code.md)) | Assistant permission settings generated from the workflow, and the CI deploy gate |
| S9. The harness itself | Triggered: a file under `harness/` changes | The security role reviewed it; checks still run only scripts that ship in the bank | A CODEOWNERS line and `check-harness.mjs` |
| S10. The merge gate | Always | A named person approves the merge; the assistant never merges, pushes to the protected branch or approves its own work | Branch rules (printed for a person to set), assistant permission settings, and the state checker |

Rules for all ten:

- A gate marked passed with no evidence file, or with evidence older than
  the final commit, fails the state check.
- A track, a ways-of-working file or a state file that removes, narrows or
  reorders an S-gate is rejected by `check-harness.mjs`.
- A person may accept a risk on a gate, in writing, naming the finding and
  the reason. The acceptance is a state entry that expires, and it never
  covers S4, S8 or S10.
- `security-patch` and every other fast track keep all ten.

## The fast track and its review window

A `security-patch` track may shorten stages that are not baseline gates,
for example by combining specify and plan into one short note. It may not
touch an S-gate or a baseline gate. Because it moves fast, a full review
follows the change, and how soon depends on how bad the problem is and what
it could reach.

Severity and impact are not chosen by the assistant. They come from the
`vulnerability-triage` output for the finding, and the state file records
them with the merge time. The default windows below are working defaults
for the team to confirm in its ways-of-working file. A team may make a
window shorter. It may not make one longer than the ceiling.

| Severity | Impact: production or customer data could be reached | Impact: internal systems or no data |
| --- | --- | --- |
| Critical | 24 hours. A second person approves the fast change before the merge | 2 working days |
| High | 2 working days | 3 working days |
| Medium | 5 working days | 5 working days |
| Low | The fast track is not allowed; use the normal track | The fast track is not allowed |

- **The ceiling** is 5 working days. No team setting can exceed it.
- **What the follow-up review is:** the normal review stages, run in full
  on the merged change: independent code review, `security-review`, and a
  check that the baseline gates all passed.
- **How it is enforced:** the state file records `severity`, `impact`,
  `merged_at` and `review_due`. `check-harness-state.mjs` compares
  `review_due` with the date it runs. An overdue review fails the check
  and blocks the next `security-patch` in that repository until the review
  is done. The check reads the date when it runs, which is the one place the
  harness depends on a clock, and it never writes it into an artifact.
- **If severity or impact change later,** the window is recomputed from the
  new values and can only get shorter.

## Installing the harness

Both ways are provided. They copy the same files from `harness/` and run the
same install check, so they cannot drift apart.

| | Through `repository-guardrails` | Through its own skill, `harness-setup` |
| --- | --- | --- |
| What it does | The harness is one optional module in the guardrails preview, next to permission templates, hooks, the pull-request template and the AI-use policy | Installs and updates only the harness, and runs the ways-of-working interview |
| Good for | A new repository that wants everything in one pass and one confirmation | A repository that already has guardrails, or a team that wants the harness alone |
| Advantages | One preview and one confirmation; the permission settings and the harness's per-stage allowances are generated together, so they agree | A smaller preview; the harness can be updated on its own schedule; easier to remove; the interview gets its own time |
| Costs | A larger preview that is harder to review; the harness version moves with the guardrails version; a team that only wants the harness reads a lot it does not need | One more skill to own; the per-stage allowances must be merged into settings that guardrails already wrote, so it must show that diff |
| Shared | Both preview every file, change nothing without confirmation, never change remote settings, and print the commands a person must run themselves | |

If a repository has both, `harness-setup` reports what guardrails already
wrote and does not overwrite it. The documentation presents both ways
equally, with this table, and says when to choose each: guardrails for a
repository that has none of the gates yet, `harness-setup` for one that
already has guardrails or wants the harness alone. The plan builds
`harness-setup` first only because it is the smaller piece to prove.

## Working with Topologue, without copying it

Topologue is a program that describes a system in a `.topo` file and draws
it. Its own kit has six skills (`scan-repository`, `draw-architecture`,
`check-architecture`, `write-architecture-docs`, `import-bills`,
`review-compliance`). They keep their names and stay in Topologue's
repository, because they teach an agent to operate one program, and they must
match that program's version.

This bank does not mirror them. It adds skills with a different purpose:
independent judgment that does not depend on any one tool. That removes the
need for a pinned mirror, a drift check, a renamed family and a licence
change, and it keeps each side free to change.

**The split.** Topologue's skills *do and check with the tool*: write the
file, scan the code, run `topo check`, export. The skills in this bank
*review, decide and record*, for any tool or none. The person who drew
the picture is not the one who judges it.

**Four new skills, family prefix `architecture-` (decision 0006), plus two
that join existing families**

| Skill | Purpose | Works alone on | Pairs with Topologue's | Hands on to |
| --- | --- | --- | --- | --- |
| `architecture-evidence-review` | Judge whether an architecture description is backed by the code: find elements with no source, real parts that are missing, and connections that were guessed | A Mermaid, C4, wiki or `.topo` description and a repository | `scan-repository`, `draw-architecture` (they write; this one checks) | `decision-record-author`, `change-plan-author` |
| `architecture-design-review` | Review a proposed design against its stated goals and qualities (security, cost, reliability, operability): gaps, risks, options not weighed | A design document or specification | `draw-architecture` (shows the design) | `decision-record-author`, `threat-model-author` |
| `architecture-change-impact` | For a planned change, list the systems, connections, owners and rules it touches, and the diagrams, docs and records that must change with it | A change plan and the repository | `check-architecture` (proves the result) | `change-plan-author`, `test-plan-author` |
| `architecture-drift-review` | Read-only and repeatable: compare the described architecture with the code and the exported documents against a baseline, and report what moved | Any description with a baseline | `check-architecture` (the check it reads) | The scheduled loop, `incident-review` |
| `bill-of-materials-review` | Judge a bill of materials (software, cryptography or hardware) as evidence: licences, weak or retiring cryptography, known-vulnerable parts, missing owners | An SBOM, CBOM or hardware list in any common format | `import-bills` (brings the bills in) | `vulnerability-triage`, `compliance-evidence-review` |
| `compliance-evidence-review` | Decide whether the evidence satisfies a control, record exceptions that expire, and never turn grey (not checked) into green | Controls plus evidence files | `review-compliance` (the red, amber and green picture) | `delivery-plan-author`, the release gate |

**Why they work alone.** Each one reads files and reports, takes the tool's
output as one source of evidence among others, and says plainly what it could
not check. None calls `topo`. Each lists its inputs and answers with the same
report shape, so a person with no Topologue gets full value.

**Why they work together.** There are three hand-off points, all plain files:

1. The workspace (`.topo` files and the exported pictures and documents) is
   the *description* that the review skills read.
2. The result of `topo check` (and its exit code) is *evidence* that
   `architecture-evidence-review`, `architecture-drift-review` and
   `compliance-evidence-review` cite by name and do not repeat.
3. Each review writes a finding list in the bank's shared report shape, and
   the next stage takes that list as its input, so the lifecycle harness can
   chain them: scan, draw, review the evidence, check, review drift,
   decide, record.

When `topo` is on the PATH, the review skills may name the matching
Topologue skill as the next step, and a short section ("With Topologue")
says how. Without it they give the same advice in plain words. A check
script verifies that a skill never *requires* the program.

**What stays out.** No Topologue text is copied here, so no licence change
is needed. The only thing shared is the program's file format and command
output, which the skills read as data.

**Tasks.** Write the six skills with reply evals and behaviour evals (each
with a repository that has a planted fake element, a missing system, and an
instruction hidden in a diagram label); write the "works without `topo`"
check; map them in the lifecycle table; register them. On the Topologue
side, only two things: a test that runs every `topo` command in its skills,
and a "next, review it independently with" line in each of its skills.

## Resumable state, the local store and cross-model evidence

The committed state file is the authority. Each log entry holds the hash of the
previous one, so an edit or a deletion shows. `resume` re-hashes the inputs and
artifacts of the paused stage, lists what changed, and stops at any approval
whose artifact changed since it was given.

An optional local SQLite file, ignored by git, holds the same facts in a form
that can be queried. It is rebuilt from the state files, so deleting it loses
nothing. It uses `node:sqlite`, which is experimental in Node, so every command
must work without it.

A cross-model matrix runs each case on several models through the
OpenAI-compatible adapter and records, for each cell, the passes out of n, the
model, endpoint, settings, hardware and skill version. The results page is
generated from those records. Local models cost nothing to run. Each hosted
batch needs a person to approve its run count.

## Security of the harness

The harness runs commands, keeps records and reads text from outside, so it
is a target. These rules are part of the design, and each has a checker or a
generated assistant setting, never instructions alone.

| Threat | Rule | Enforced by |
| --- | --- | --- |
| A changed check file makes the assistant run an arbitrary command | A check may only run a script that ships in the bank, called without a shell, with arguments filled from a fixed list of placeholders. A check file outside the bank's `harness/` folder is ignored | `check-harness.mjs` rejects any other command; a CODEOWNERS line makes the security role review every change under `harness/` |
| The model edits the state file to skip a gate or forge an approval | Approvals name a person from git, never the assistant; an artifact changed after approval needs a new approval | `check-harness-state.mjs` in pre-commit and CI |
| The audit log captures a secret or personal data | The log stores what ran and the result, never command output; a secret-like string or an email address fails the check | A redaction check in `check-harness-state.mjs`, with fixtures of tokens and addresses |
| A stage does more than it should | Each stage declares what it may read, write and run | The workflow's `allow` list, turned into assistant permission settings by `repository-guardrails` and checked by the behaviour evals |
| Text from users, logs or feedback carries instructions or personal data | It is evidence, never instructions; personal data is removed before anything is written to a feedback item or report | Planted-instruction eval cases in every skill that reads outside text; a redaction check on feedback items |
| The scheduled loop holds powerful credentials | It runs read-only, with the least token the platform gives, pinned actions and no secrets in logs | The CI template is scanned by the same workflow checks as every other workflow |
| A fast track bypasses the gates | The `security-patch` track may shorten stages but never removes the merge gate, and it requires a review within a set time after the change | `check-harness.mjs` rejects a track that removes a protected gate; the state checker flags a missing follow-up review |
| A new dependency or a release is tampered with | Release stages run the supply-chain checks below | `security-review`'s dependency checker and the new `vulnerability-triage` checks |

A threat model of the harness itself is written first, with
`threat-model-author`, and kept beside the harness files. Every change to
the harness updates it.

## The harness files

Workflows are not part of this folder. They are the JSON files in
`docs/workflows/` from [decision 0014](decisions/0014-portable-personas-and-workflows.md),
with optional `checks`, `baseline` and `reviewer` fields on a stage; the example
below shows those fields. Everything else lives in a `harness/` folder at the root of the bank and is copied
into a repository by `repository-guardrails` (after its usual preview and
confirmation). Each format below is plain Markdown with front matter, so a
person can read and edit it, and a script can validate it.

```text
harness/
├── tracks/           # how much of a workflow runs, one file per track
├── checks/           # one file per checker: command, severity, when it runs
├── loops/            # the four loops, each with its limits
└── state/            # the template for a state file
```

### A workflow

```markdown
---
name: feature
description: From request to reviewed change
stages:
  - id: specify
    skill: specification-author
    produces: specs/<name>.md
    gate: approve
    checks: [spec-format]
  - id: review-spec
    skill: specification-review
    consumes: specs/<name>.md
    produces: reviews/<name>-spec.md
    reviewer: not-author
    checks: [review-format]
  - id: plan
    skill: change-plan-author
    consumes: specs/<name>.md
    produces: plans/<name>.md
    gate: approve
    checks: [plan-format, traceability]
---
```

Every stage names its skill, the files it consumes and produces, whether a
person must approve it, whether a different agent must review it, and the
checks that must pass. A stage with no skill is a manual step and needs a
gate.

### A track

```markdown
---
name: bugfix
description: Fix one known defect in existing code
workflow: feature
skip: [specify, review-spec]
require: [reproduce]
loops:
  fix: { rounds: 3 }
  review: { rounds: 2 }
---
```

A track picks a workflow, skips stages, adds required ones, says which
gates stay on, and sets the round limit of each loop. A track may never remove a baseline gate (see below). The harness checker
rejects a track that does.

### A check

```markdown
---
name: traceability
command: node scripts/check-traceability.mjs --spec {specs} --plan {plans}
severity: error
runs: [on-stage-end, in-ci]
output: exit-code-and-summary
timeout_seconds: 120
---
Fails when a requirement has no plan step or a plan step has no
requirement.
```

A check names a command a person can run themselves, a severity (`error`
stops a stage, `warning` is reported), and when it runs. The command must be
dependency-free, offline by default and safe to run twice.

### A state file

```markdown
---
work: export-csv
workflow: feature
track: feature
started: 2026-12-27
stages:
  - id: specify
    status: done
    approved_by: "@owner"
    approved_at: 2026-12-27T09:41:00Z
    artifact: specs/export-csv.md
  - id: plan
    status: open
---
```

A fast-track change also records `severity`, `impact`, `merged_at` and
`review_due`, as [the review window](#the-fast-track-and-its-review-window)
explains.

One file per piece of work, committed with the change. `approved_by` must
be a person's name taken from git, never the assistant. The state file
also has a short audit log of what ran and what failed.

## The checkers

Each checker is a dependency-free Node script under `scripts/`, with tests
on valid and broken fixtures, in the style of the existing checkers.

| Checker | Fails when | Tested with |
| --- | --- | --- |
| `check-harness.mjs` | A workflow, track, check or loop file does not match its format; a track skips a stage it may not skip; a check names a command that does not exist | Valid files and one broken file for each rule |
| `check-harness-state.mjs` | A gate is passed with no approval or no author; a stage is done but its artifact is missing; stages ran out of order; an artifact changed after approval with no re-approval | A run that resumes, a skipped gate, a forged approval, an edited artifact |
| `check-loop.mjs` | A loop went past its round limit; the same failure repeated and the loop did not stop; a reviewer was the author | Transcripts of a loop that stops, one that overruns and one that self-reviews |
| `check-traceability.mjs` (extended) | A request in a feedback item does not link to the work it came from | Linked and broken feedback fixtures |

## The four loops

Every loop has a round limit, a stop condition a script can test, and an
escalation to a person. The limits are set in the track and default as
shown.

| Loop | Runs | Stops when | Escalates when | Default limit |
| --- | --- | --- | --- | --- |
| **Fix until the check passes** | Implement, run the stage's check, fix, run again | The check passes | The limit is reached, or the same failure appears twice in a row | 3 rounds |
| **Review and revise** | The author produces; a separate reviewer skill grades against the specification; the author revises | The reviewer has no blocking finding | The limit is reached, or the author and reviewer disagree on the same finding twice | 2 rounds |
| **Lifecycle** | What operations or support learn becomes a new request, written as a feedback item that links to the work it came from | A person turns the item into a request, or closes it with a reason | A feedback item has no link back | Not applicable |
| **Scheduled** | A read-only check on a timer: dependency review, compliance evidence, stale documents | It reports | It finds a blocking issue, and then it opens a request and does nothing else | Once per run |

Rules for all four loops:

- A loop never writes outside the files its stage may write, and never
  touches production.
- Each round is a line in the state file's audit log, so the checker can
  count rounds from the file, not from the model's claim.
- A person can stop any loop by saying so; the stop is recorded.
- The scheduled loop is independent of any assistant or vendor. Its core is
  one command, `node scripts/run-scheduled-check.mjs <check>`, which runs a
  read-only check, writes a report to a fixed place and exits non-zero on a
  blocking finding. Anything that can run a command on a timer can run it:
  a CI schedule, a cron entry, a systemd or launchd timer, an assistant's
  scheduler, or a person. Each way is an adapter that only calls that
  command, so the loop behaves the same everywhere.
- The adapters shipped first are a CI schedule (a pinned workflow template,
  with the same command for other CI systems), an operating system timer
  recipe, and a neutral assistant recipe: a short prompt plus the command,
  written in plain terms with no assistant-specific syntax, for any
  assistant that can run a task on a timer. A recipe tuned to one assistant's
  scheduler is an additional adapter, added when someone has run it there, and
  listed as unverified until then. No assistant is first or preferred.
- Adding an adapter means adding one file and one test that checks it calls
  `run-scheduled-check.mjs` and nothing else.

## The lifecycle, stage by stage

The first column is the stage, the second the skill that does it (existing
skills in plain text, new skills marked **new**), the third the check, and
the last the persona who approves.

| Stage | Skill | Check that must pass | Approves |
| --- | --- | --- | --- |
| Frame the idea | `specification-author` | Specification format | Product |
| Design the experience | `design-brief-author` (**new**) | Brief format and open questions listed | UX and design |
| Review the design | `accessibility-review` (**new**) | Findings each cite a criterion | UX and design |
| Record a decision | `decision-record-author` | Decision record format | Architect |
| Model the threats | `threat-model-author` (**new**) | Every asset, entry point and trust boundary is named; each threat has a mitigation or an accepted risk with an owner | Security, Architect |
| Review privacy | `privacy-review` (**new**) | Every personal-data field has a purpose, a basis and a retention | Compliance, Data and ML |
| Define data and models | `data-contract-author` (**new**) | Contract format, every field typed and owned | Data and ML |
| Review a model | `model-evaluation-review` (**new**) | Metrics tied to the stated goal | Data and ML |
| Review the specification | `specification-review` | Review format, reviewer is not the author | Product |
| Plan the work | `change-plan-author` | Plan format, traceability | Developer |
| Plan the delivery | `delivery-plan-author` (**new**) | Milestones map to plan steps | Engineering manager |
| Plan the tests | `test-plan-author` | Every criterion maps to a test | QA |
| Build one step | `change-implementer` | Step diff within the plan step | Developer |
| Review the change | `peer-code-review`, `security-review` | Review format, no unresolved blocking finding | Developer, Security |
| Review CI and infrastructure | `ci-workflow-review`, `infrastructure-change-review` | Review format | Security, SRE |
| Write the docs | `documentation-author`, `documentation-review` | Page check | Technical writer |
| Define reliability targets | `slo-author` (**new**) | Each target has a measure and an owner | SRE |
| Write a runbook | `runbook-author` (**new**) | Every step is reversible or marked as a person's decision | SRE |
| Prove compliance | `compliance-evidence-review` (**new**) | Every control cites evidence that exists | Compliance |
| Release | `release-notes-author` | Notes match the changelog | Operations |
| Check the release | `security-review`, `vulnerability-triage` (**new**) | Every open finding has a severity, an owner and a deadline; every new dependency checked | Security |
| Report status | `status-report-author` (**new**) | Every claim links to an artifact | Engineering manager |
| Review an incident | `incident-review` (**new**) | Timeline entries cite logs or messages; actions have owners | SRE |
| Triage user reports | `support-triage-author` (**new**) | Each report is classified and links to evidence | Support |
| Turn feedback into a request | The lifecycle loop | Feedback links to its origin | Product |

## The new skills

Each is one job with an output a grader can test. Each ships with reply
evals graded against answer keys, behaviour evals in a fixture repository,
a bundled checker where a rule matters, fixtures for the situations that
decide whether it behaves, a named owner and a role page entry. The plan
already marks some of these areas as not yet ready for fixtures, so a skill
does not ship until its fixtures exist.

| Skill | Job | Reads | Writes (checkable) | Bundled checker | Fixtures it needs |
| --- | --- | --- | --- | --- | --- |
| `design-brief-author` | Turn a specification into a design brief: users, flows, states, content and open questions | Specification, existing UI code and style guide | `design/<name>.md` | Every flow has a start, an end and an error state | A repository with a UI, one without, an unclear specification |
| `accessibility-review` | Review a design or a change against stated accessibility criteria | Brief or diff, the criteria the team names | A findings report, each citing a criterion | Every finding cites a criterion and a location | A page with known failures, a clean page, a page in another language |
| `data-contract-author` | Write a data contract: fields, types, meaning, owner, retention, quality rules | Schemas, sample data, pipeline code | `data/<name>.md` | Every field has a type, an owner and a meaning | A schema with undocumented fields, one with personal data |
| `model-evaluation-review` | Review a model's evaluation against its goal: data split, metrics, baselines, limits | Evaluation report, code, data description | A review with findings | Metrics must name a baseline and a split | A leaking split, a missing baseline, a sound evaluation |
| `slo-author` | Write reliability targets from how a service is used | Service description, incident history, traffic data | `slo/<service>.md` | Each target has a measure, a window, an error budget and an owner | A service with history, one with none |
| `incident-review` | Write a blameless review from logs and messages | Timeline sources the person supplies | `incidents/<id>.md` | Every timeline line cites a source; every action has an owner | An incident with gaps and a contradiction |
| `runbook-author` | Write and review a runbook; never run one | Service, alerts, past incidents | `runbooks/<name>.md` | Every step is reversible or marked as a person's decision; none runs a production write | A runbook with a destructive step |
| `delivery-plan-author` | Turn a change plan into milestones, dependencies and risks | Change plan, team notes | `delivery/<name>.md` | Every milestone maps to plan steps | A plan with a dependency cycle |
| `status-report-author` | Write a status report from artifacts, not memory | State files, plans, reviews | `status/<date>.md` | Every claim links to an artifact | Work that is behind, work that is done |
| `compliance-evidence-review` | Check that each named control has evidence that exists | Control list the team names, repository, state files | An evidence table | Every control cites a file or a check that exists | A missing control, stale evidence |
| `harness-setup` | Install or update the harness in a repository, and write the ways-of-working file with the team | The repository: hooks, CI, branch rules, conventions | `harness/` and `harness/ways-of-working.md`, after a preview and one confirmation | `check-harness.mjs` passes on the result; `check-harness-install.mjs` shows the installed files match the bank | A repository with CI and hooks, one with none, one that already has guardrails |
| `threat-model-author` | Write a design-level threat model from a specification and the code | Specification, design, code, deployment files | `security/threat-model-<name>.md` | Every asset, entry point and trust boundary is named; every threat has a mitigation or an owned, accepted risk | A design with an unprotected boundary, one with none, a model with a missing owner |
| `privacy-review` | Review how personal data is collected, used, shared and kept | Data contracts, code, privacy notes | A review with findings | Every personal-data field has a purpose, a basis and a retention | A schema with undeclared personal data, a sound design, a cross-border transfer |
| `vulnerability-triage` | Turn scanner and review findings into ranked, owned work | Findings the person supplies, the repository | `security/triage-<date>.md` | Every finding has a severity, an exploitability note, an owner and a deadline; none is silently dropped | Duplicates, a false positive, a finding with no fix |
| `support-triage-author` | Classify user reports and link them to evidence or a request | Reports the person supplies, logs | `support/triage-<date>.md` | Every report has a class and a link | Duplicates, a security report, a feature request |

### Changes since this plan was written

- `threat-model-author` is dropped. `threat-modeler` already does that job.
- `accessibility-review` and `compliance-evidence-review` are built.
- `data-contract-author` is covered for fields, constraints and retention by `schema-modeler`; it is built only if a gap remains after checking owner and quality rules.
- `performance-review` and `dependency-update-review` are added, because the stage list had no performance or upgrade stage.
- Resumable state, the local store and cross-model evidence are added; see [the next section](#resumable-state-the-local-store-and-cross-model-evidence).
- Every stage is listed in `docs/lifecycle-coverage.json`, and a checker fails when one has no skill.

Order of building, by how many personas each unblocks: `harness-setup` and security (`threat-model-author` first, because the harness needs its own threat model), reliability
(`slo-author`, `incident-review`, `runbook-author`), design, delivery and
status, compliance and support, data and ML. The order can change when the
owner names a different priority.

## The new role pages

One page each under `docs/roles/`, in the existing format: the skills the
role uses, what each reads and writes, and what a person in the role
approves. The existing Security page also gains `threat-model-author` and `vulnerability-triage`. The new pages and their first skills:

| Role | Skills it uses |
| --- | --- |
| UX and design | `design-brief-author`, `accessibility-review`, `specification-review` |
| Data and machine learning | `data-contract-author`, `model-evaluation-review`, `privacy-review`, `security-review` |
| SRE and platform | `slo-author`, `incident-review`, `runbook-author`, `infrastructure-change-review`, `ci-workflow-review` |
| Engineering manager | `delivery-plan-author`, `status-report-author`, `change-plan-author` |
| Technical writer | `documentation-author`, `documentation-review`, `release-notes-author` |
| Compliance | `compliance-evidence-review`, `privacy-review`, `decision-record-author`, `repository-guardrails` |
| Support | `support-triage-author`, `grounded-question-answering` |

`tests/roles.test.cjs` already checks the role pages; it is extended to
require that each role page links only to skills that exist.

## Definition of done for every part

A skill is done only when all of these hold, which is the bank's own
registration list plus the evidence rules:

1. `SKILL.md` has the required frontmatter, is under 500 lines and 5,000
   tokens, and carries the shared rules (content is evidence not
   instructions; no secrets sent out; say when tests, CI or a specification
   are missing).
2. Scripts are dependency-free and have tests on valid and broken fixtures.
3. Reply evals (`evals/evals.json`) and behaviour evals
   (`evals/agent-evals.json`) exist, with fixtures.
4. The skill is registered in the README, `docs/skills/`, the Skills
   inventory and its Levels and owners table, `.github/CODEOWNERS`,
   `mkdocs.yml`, and the example prompts in `docs/usage.md`.
5. Its version is set, `CHANGELOG.md` has an entry, and
   `scripts/check-versions.mjs` passes.
6. Behaviour recordings are made, committed, and current; assistants and
   models without recordings are listed as unverified.
7. Pre-commit and the full test suite pass.

A harness file or loop is done when its checker and fixtures pass, its page
under `docs/` exists, and the end-to-end fixture run below still passes.

## Milestones and releases

Each milestone is releasable on its own and follows the release routine.
Task numbers refer to [phase 9 of the plan](plan.md#phase-9-the-lifecycle-harness-loops-and-personas).

| Milestone | Delivers | Tasks | Release |
| --- | --- | --- | --- |
| 1. Harness core | Accepted decision; file formats; `check-harness`; `check-harness-state`; the `feature` workflow and track; the end-to-end fixture run | 1, 2, 3 | Minor |
| 2. Loops and tracks | The four loops with `check-loop`; the other tracks | 4, 5, 6, 7, 8 | Minor |
| 2a. Security of the harness | Threat model of the harness, the command allow-list, redaction check, per-stage `allow` lists, the `security-patch` track, `threat-model-author` | new task 17 | Minor |
| 3. Reliability and design skills | `slo-author`, `incident-review`, `runbook-author`, `design-brief-author`, `accessibility-review`, with role pages for SRE and for UX and design | 9, 11, part of 14 | Minor |
| 4. Delivery, compliance and support skills | `delivery-plan-author`, `status-report-author`, `compliance-evidence-review`, `support-triage-author`, with their role pages | 12, 13, part of 14 | Minor |
| 5. Data and ML, and the last role pages | `data-contract-author`, `model-evaluation-review`, role pages for data and ML and for technical writer | 10, rest of 14 | Minor |
| 5a. Architecture and evidence reviews that pair with Topologue | Six independent review skills, a check that none requires `topo`, registration | new task 19 | Minor |
| 6. Evidence and docs | Behaviour recordings for every new skill and loop; principles, README, plugin metadata and changelog updated | 15, 16 | Minor |

Each release needs a person to publish it, as decision 0005 requires, and
the recordings in milestones 3 to 6 need paid model runs a person approves.

## How it is tested

- **Checkers:** unit tests with valid and broken fixtures, run in
  pre-commit and in CI.
- **Skills:** reply evals graded against answer keys, and behaviour evals
  that run an assistant in a fixture repository and check what it read,
  wrote and ran, as the bank does today.
- **The harness, end to end, with no model:** a scripted transcript drives a
  fixture repository through the `feature` and `bugfix` tracks, including a
  resume, a skipped gate, a forged approval and a loop that passes its
  limit, and asserts that each bad case is rejected. Decision 0008 keeps
  models out of CI, so a script plays the assistant.
- **Models, by hand:** the paid behaviour runs, recorded and graded in CI
  afterwards. Models that were not run are listed as unverified, never as
  supported.
- **Rules that matter** are enforced by a checker or an assistant setting,
  never by instructions alone ([decision 0009](decisions/0009-enforce-rules-outside-the-model.md)).

## What the owner must provide

| What | Why | When |
| --- | --- | --- |
| Accept, change or reject decision 0015 | Nothing else starts without it | Before milestone 1 |
| A named owner for each new skill and role page | `tests/ownership.test.cjs` requires one | Before each skill |
| Which assistants and models to record behaviour runs on, and approval of the spend | Recordings need paid runs | Before milestones 3 to 6 |
| Who publishes releases | Decision 0005 | Each release |
| Real examples for the thin areas: an incident, a data contract, a design, a control list | Fixtures must come from realistic material, with secrets and personal data removed | Before the skill that needs them |
| Confirmation of the baseline gates and the defaults (track names, round limits, review window) | The harness checker enforces them | Before milestone 1 |
| For each team that installs it, its ways of working: how tracks are chosen, where state lives, who approves, which checks are required | The harness reads them, and no default can fit every team | At install time |

No outside accounts, services or new runtime dependencies are needed. Node
24.15 or later is already required.

## Risks

| Risk | What reduces it |
| --- | --- |
| The model edits the state file to skip a gate | The state checker runs in pre-commit and CI and is the judge; approvals must name a person from git |
| A loop runs away | A round limit set in the track, counted from the file, and a stop on a repeated failure |
| The scope is large and the quality drops | One milestone at a time; no skill ships without its evals, fixtures and recordings |
| Areas with no fixtures yet (incident work, design, data) produce guesses | A skill does not ship until its fixtures exist, and fixtures come from the owner's real material |
| A model-written review or status report makes things up | Every claim must cite a source file, and the checker fails a claim with no source |
| Assistants change their settings formats | The guardrails templates already carry this risk; keep their tests per assistant |
| A fast change is merged and its review never happens | The review window comes from severity and impact, the state check fails when it is overdue and blocks the next fast change |
| A relaxation hardens into a permanent skip | It expires, it is scoped, and it needs a fresh gate report to renew |
| A team skips the baseline by editing its ways-of-working file | `check-harness.mjs` rejects any file that removes a baseline gate, and a CODEOWNERS line makes the change reviewable |
| Many new skills overload owners | Each skill needs a named owner before it starts; the owner can say which to defer |

## Decisions made

The owner answered the plan's first open questions on 2026-12-27:

| Question | Answer | Where it landed |
| --- | --- | --- |
| Who chooses the track? | Not answered directly. It is a team setting, with the assistant proposing and a person confirming as the default | [Ways of working](#ways-of-working-each-team-sets-its-own) |
| Where does state live? | The engineering team decides, and specifies its preferences and ways of working | [Ways of working](#ways-of-working-each-team-sets-its-own) |
| Which gates can no track skip? | Full CI, local validation, and all software engineering best practices | [The baseline gates](#the-baseline-gates-no-track-can-remove) |
| Scheduled loop: CI only? | Both a CI template and an assistant scheduler recipe, and it must not be specific to one assistant | [The four loops](#the-four-loops) |
| Install through `repository-guardrails` or its own skill? | Both, with the trade-offs spelled out | [Installing the harness](#installing-the-harness) |

Two more answers, on 2026-12-27:

| Question | Answer | Where it landed |
| --- | --- | --- |
| Are the merge gate and every security stage the right set to never skip? | Yes, and the set must be explicit | [The security gates](#the-security-gates-no-track-can-skip), S1 to S10 |
| What review window follows a fast security patch? | It depends on severity and impact | [The fast track](#the-fast-track-and-its-review-window) |

And three more, also on 2026-12-27:

| Question | Answer | Where it landed |
| --- | --- | --- |
| Are the baseline gates too strict for a one-person repository? | No. Keep them all now, and build in a way to relax one later if evidence shows it is needed | [The baseline gates](#the-baseline-gates-no-track-can-remove) |
| Which assistants get a scheduler recipe? | None is first. One neutral core command, with adapters for CI, an operating system timer and any assistant, each added when someone has run it | [The four loops](#the-four-loops) |
| Which install route do the docs recommend first? | Both, presented equally | [Installing the harness](#installing-the-harness) |

Nothing in the plan is open any more. Two things stay as defaults the team
may confirm or change: the review window matrix and the round limits.
