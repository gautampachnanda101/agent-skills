# change-plan-author

**Version 1.2.1 · [`SKILL.md`](https://github.com/gautampachnanda101/agent-skills/blob/main/skills/change-plan-author/SKILL.md) · plugin name `agent-skills:change-plan-author`**

Breaks an approved specification, design, or written request into a
sequence of small changes that each fit one review. Every step names the
files it touches, an existing example in the repository to follow, the check
that proves it works, its size, and the steps it depends on. Each step ends
at one commit, and hard-to-undo steps state their rollback, so the work can
stop safely after any of them. It reads the code
first and plans only changes it has located.

## Grounded in

Review effectiveness falls sharply past about 400 changed lines in one
sitting, as Jason Cohen's SmartBear study found and
[peer-code-review](peer-code-review.md) applies. So no step in a plan
should be larger than that.

## Use it

> Plan the work for the CSV export spec as a sequence of reviewable changes.

It writes no code. To plan the tests, use
[test-plan-author](test-plan-author.md).

<!-- generated:concrete-examples:start -->

## Concrete example

**Verified by:** [routing prompt fixture](https://github.com/gautampachnanda101/agent-skills/blob/main/tests/routing-prompts.json), the routing regression check, [behavior eval](https://github.com/gautampachnanda101/agent-skills/blob/main/skills/change-plan-author/evals/evals.json), [recorded behavior: pass rate unmeasured; transcript: near-miss-build](https://github.com/gautampachnanda101/agent-skills/blob/main/skills/change-plan-author/tests/agent-transcripts/near-miss-build.json).

### Prompt

> Split this feature into small pull requests in a sensible order

### Expected result

An ordered table of small tasks naming the real files (routes.js, query.js with countRows, ReportTable.js), each with a check and size, covering the export endpoint, the row-limit 413, quoting and formula escaping, and the button.

<!-- generated:concrete-examples:end -->
