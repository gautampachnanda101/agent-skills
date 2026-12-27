# architecture-design-review

**Version 1.0.0 · [`SKILL.md`](https://github.com/gautampachnanda101/agent-skills/blob/main/skills/architecture-design-review/SKILL.md) · plugin name `agent-skills:architecture-design-review`**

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
