# The lifecycle harness

The harness is a folder of plain files that says which stages a piece of work
goes through, which skill does each stage, who approves it, and which checks
must pass. It is the first part of [decision 0015](decisions/0015-lifecycle-harness-loops-and-personas.md),
which is still Proposed. The full design is in the
[lifecycle harness plan](lifecycle-harness-plan.md).

Every skill still works alone. The harness only joins them.

The harness extends [decision 0014](decisions/0014-portable-personas-and-workflows.md).
There is one workflow format: the JSON files in `docs/workflows/`, checked by
`scripts/check-workflows.mjs`. A stage may also carry `checks` (names of files in
`harness/checks/`), `baseline` (the security gates it satisfies) and a `reviewer`
of `not-author`. `scripts/check-harness.mjs` runs main's workflow checker first and
then these extra rules. Tracks no longer list gates; the stages set them.

## What is in `harness/`

| Folder | Holds |
| --- | --- |
| `workflows/` | The ordered stages of one kind of work. The `feature` workflow runs from specification to merge. |
| `tracks/` | How much of a workflow runs. The `feature` track runs all of it. |
| `checks/` | One file per check: the command, how serious a failure is, and when it runs. |
| `loops/` | The round limit of each loop. |
| `state/` | A template for the record kept with each piece of work. |

`harness/relaxation-template.md` is the decision record to copy when a team
wants to relax a baseline gate.

## Check the files

```sh
node scripts/check-harness.mjs
```

The checker fails when a file is malformed, a stage has no skill and no gate,
a check names a command that does not exist, or a track skips a stage that
carries a baseline gate. A relaxation passes only when its decision record is
Accepted, names the gate and the track, cites a gate report, is signed by the
code owner and has not expired. The gates `no-secrets`, `person-merges` and
`security-gates` never accept one.

## Check the record of a piece of work

```sh
node scripts/check-harness-state.mjs harness/state/export-csv.md
```

The checker fails when a gate was passed with no author or approver, when the
approver is the author or looks like an assistant, when a stage ran before the
one it needs, when an approved artifact changed afterwards, or when a baseline
gate is marked passed with no evidence. For a fast-track change it also fails
when the review date is later than the severity and impact allow, or when the
follow-up review is overdue. An overdue review blocks the next fast-track
change.

## Check the loops

```sh
node scripts/check-loop.mjs harness/state/export-csv.md
```

Each round of a loop is a line in the state file's `log`, so the checker counts
rounds from the file, not from the model's claim. It fails when a loop runs
past its round limit, repeats the same failure without escalating to a person,
reaches its limit still failing, or keeps going after a person stopped it. In
the review loop it also fails when a reviewer is the author or the same finding
is disputed twice. A feedback entry with no link to its origin fails, and so
does a scheduled check that writes a file.

The tracks are `feature`, `bugfix`, `refactor`, `docs-only` and
`security-patch`. The last three run the same workflow without the
specification stages, and every baseline gate stays on.

## Check state files and reports for secrets

```sh
node scripts/check-redaction.mjs harness/state/*.md harness/reports/*.md
```

The checker fails when a state file, audit log or report holds a private key,
a token in a well-known shape, a credential set to a value, a personal email
address or a long run of encoded data. It prints the line and the kind of
match, never the matched text. It is a net: the repository's own secret scanner
still runs.

## Run a check on a schedule

```sh
node scripts/run-scheduled-check.mjs <check>
```

The check must be a file in `harness/checks/` that lists `scheduled` in `runs`.
The command runs without a shell, with a timeout, and the only file written is
`harness/reports/<check>.md`, which has no date, so the same result gives the
same report. The exit code is 0 for no blocking finding, 1 for a blocking
finding, and 2 when the check could not run.

The command does not depend on any assistant. `harness/adapters/` has a CI
schedule, an operating system timer recipe and a neutral assistant recipe.
Each calls that one command and nothing else. The recipes use the name
`dependency-review` as an example; add a check file of that name, or change the
name, before you use one.

## Report on the gates

```sh
node scripts/report-gates.mjs harness/state/*.md
```

The report counts, for each baseline gate, the runs, the failures, the
failures that were real defects and the minutes spent. A relaxation must cite
one of these reports.
