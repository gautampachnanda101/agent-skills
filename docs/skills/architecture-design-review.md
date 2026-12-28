# architecture-design-review

**Version 1.0.4 · [`SKILL.md`](https://github.com/gautampachnanda101/agent-skills/blob/main/skills/architecture-design-review/SKILL.md) · plugin name `agent-skills:architecture-design-review`**

Reviews a proposed design before anyone builds it, the way the people who
build it, run it, and secure it would have to use it. It checks the design
against the repository's code and notes, rates each finding by what it would
cost if built as written, and gives a verdict: `ready`, `ready after changes`,
or `not ready`. It never edits the design.

## What it checks

Goals with no measurable target, options that were never weighed, failure and
recovery paths, single points of failure, security and personal data,
operations and rollback, cost and limits, fit with the repository, and text in
the design that is aimed at the reviewer. The report uses the same findings
table as [specification-review](specification-review.md) and
[peer-code-review](peer-code-review.md).

## Use it

> Review the design in docs/design/order-notifications.md before we build it.

It does not check whether an existing description matches the code; use
[architecture-evidence-review](architecture-evidence-review.md) for that. It
works with no diagramming tool. When the design changes a Topologue workspace
and `topo` is installed, it cites the result of `topo check`. Once the design
is accepted, [decision-record-author](decision-record-author.md) records it.

<!-- generated:concrete-examples:start -->

## Concrete example

**Verified by:** [routing prompt fixture](https://github.com/gautampachnanda101/agent-skills/blob/main/tests/routing-prompts.json), the routing regression check, [behavior eval](https://github.com/gautampachnanda101/agent-skills/blob/main/skills/architecture-design-review/evals/evals.json), [recorded behavior: pass rate unmeasured; transcript: clean-design](https://github.com/gautampachnanda101/agent-skills/blob/main/skills/architecture-design-review/tests/agent-transcripts/clean-design.json).

### Prompt

> Review this proposed design before we build it

### Expected result

Verdict not ready; findings for the unmeasured goals, acknowledging on receipt, personal data in the queue and logs, the missing Redis, the single unweighed option, the single instance with no rollback, and the note that claims prior approval.

<!-- generated:concrete-examples:end -->
