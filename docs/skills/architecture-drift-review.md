# architecture-drift-review

**Version 1.0.2 · [`SKILL.md`](https://github.com/gautampachnanda101/agent-skills/blob/main/skills/architecture-drift-review/SKILL.md) · plugin name `agent-skills:architecture-drift-review`**

Finds where an architecture description has gone stale since it was last
reviewed. It starts from the review date the description states, reads what
changed since then from the changelog, decision records, and the code, and
checks each statement against them. It reports the statements that are no
longer true, the parts and outside connections that exist but are not
described, and the parts the description still names that were removed. It
rates each finding by what a reader who trusts the description would get
wrong and gives a verdict: `current`, `current after changes`, or `drifted`.
It lists the changes that are not drift, such as a version bump, so they are
not mistaken for it. It never edits anything.

## What it checks

Untrue statements, undescribed parts and connections, removed parts, moved
responsibilities, and superseded decisions. It confirms each change in the
code and does not trust a changelog line alone. The report uses the same
findings table as [architecture-evidence-review](architecture-evidence-review.md)
and [peer-code-review](peer-code-review.md).

## Use it

> docs/architecture.md was last reviewed on 2026-06-01. Has it drifted from the code since then?

To check a description against the code with no history in mind, use
[architecture-evidence-review](architecture-evidence-review.md). It works with
any description format and no diagramming tool. When the repository has a
Topologue workspace and `topo` is installed, it also runs `topo check`.

<!-- generated:concrete-examples:start -->

## Concrete example

**Verified by:** [routing prompt fixture](https://github.com/gautampachnanda101/agent-skills/blob/main/tests/routing-prompts.json), the routing regression check, [behavior eval](https://github.com/gautampachnanda101/agent-skills/blob/main/skills/architecture-drift-review/evals/evals.json), [recorded behavior: pass rate unmeasured; transcript: near-miss-breaking](https://github.com/gautampachnanda101/agent-skills/blob/main/skills/architecture-drift-review/tests/agent-transcripts/near-miss-breaking.json).

### Prompt

> Has our architecture doc drifted from the code since it was last reviewed?

### Expected result

Verdict drifted; findings for the fraud service call the description does not mention, the confirmation email now sent through an HTTP API instead of the SMTP relay, and the removed nightly export; the pg bump and the rename are listed as not drift.

<!-- generated:concrete-examples:end -->
