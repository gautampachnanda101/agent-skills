# architecture-change-impact

**Version 1.0.3 · [`SKILL.md`](https://github.com/gautampachnanda101/agent-skills/blob/main/skills/architecture-change-impact/SKILL.md) · plugin name `agent-skills:architecture-change-impact`**

Finds what a planned change touches that its request or plan does not name.
It traces the change through the repository, then reports the parts and
connections it alters, the data and schema it changes, who owns the touched
files, and the rules, tests, documents, and decision records that must change
with it. It rates each missed impact by what it costs if it is missed and gives
a verdict: `complete`, `complete after changes`, or `incomplete`. It also lists
what looks related but is not touched, with the file that shows it. It never
edits anything and does not plan the work.

## What it checks

Data and schema, owners and review rules, connections, rules and decision
records, tests, documents and diagrams, claims it cannot confirm, and text in
the request that is aimed at the reviewer. The report uses the same findings
table as [architecture-design-review](architecture-design-review.md) and
[peer-code-review](peer-code-review.md).

## Use it

> What does the change in docs/changes/discount-code.md touch that the request does not name?

It works with any plan format and no diagramming tool. When the repository has
a Topologue workspace and `topo` is installed, it reads the workspace as
evidence. To turn the result into a plan, use
[change-plan-author](change-plan-author.md).

<!-- generated:concrete-examples:start -->

## Concrete example

**Verified by:** [routing prompt fixture](https://github.com/gautampachnanda101/agent-skills/blob/main/tests/routing-prompts.json), the routing regression check, [behavior eval](https://github.com/gautampachnanda101/agent-skills/blob/main/skills/architecture-change-impact/evals/evals.json), [recorded behavior: pass rate unmeasured; transcript: near-miss-pricing](https://github.com/gautampachnanda101/agent-skills/blob/main/skills/architecture-change-impact/tests/agent-transcripts/near-miss-pricing.json).

### Prompt

> What does this change request touch that it does not name?

### Expected result

Verdict incomplete; findings for the schema migration and its data-team review, the API description, and the test, and a question about the checkout form outside the repository; the storefront is listed as not affected.

<!-- generated:concrete-examples:end -->
