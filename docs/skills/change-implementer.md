# change-implementer

**Version 1.0.0 · [`SKILL.md`](https://github.com/gautampachnanda101/agent-skills/blob/main/skills/change-implementer/SKILL.md) · plugin name `agent-skills:change-implementer`**

Implements one confirmed step of a change plan at a time, test first. It
reads the step and the existing example the step names, writes a test and
shows it failing for the stated reason, makes the smallest change that
passes it, and ends at one commit with a `Plan-Step` trailer. It stops and
asks when the step, the test, or the environment is unclear, and never
pushes, merges, or deploys.

## Grounded in

Test-driven development's red, green cycle keeps each change tied to a
behaviour someone asked for. Small steps, each one commit, keep a review
within the roughly 400 lines past which reviewers miss defects, as
[change-plan-author](change-plan-author.md) plans them.

## Use it

> Implement step 2 of plans/csv-export.md.

Plan the steps first with [change-plan-author](change-plan-author.md), and
the tests with [test-plan-author](test-plan-author.md).

## Checks it bundles

| Checker | Fails when |
| --- | --- |
| `check-step.mjs` | A changed file is outside the step, no test changed, a test only lost lines, or the diff is over the step's size |
| `check-traceability.mjs` | An acceptance criterion has no plan task or test, or a plan, test plan, or change names a criterion the specification lacks, or a change names no plan step |

`check-step` also runs as a commit-msg hook for commits with a
`Plan-Step: <plan.md>#<n>` trailer; see
[Make a skill's rules hard](../hard-rules.md#check-what-was-produced).
