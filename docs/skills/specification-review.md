# specification-review

**Version 1.1.2 · [`SKILL.md`](https://github.com/gautampachnanda101/agent-skills/blob/main/skills/specification-review/SKILL.md) · plugin name `agent-skills:specification-review`**

Reviews a specification before anyone builds from it, the way a developer
and a tester would have to use it. It checks every claim against the
repository's code and docs, rates each finding by what it would cost if
built as written, and gives a verdict: `ready`, `ready after changes`, or
`not ready`. It never edits the spec.

## What it checks

Testability, acceptance criteria (Given, When, Then), coverage of every
requirement, failure cases, scope and non-goals, consistency with the
repository, and terms. The report uses the same findings table as
[peer-code-review](peer-code-review.md).

## Use it

> Review the spec in docs/specs/csv-export.md before we build it.

It pairs with [specification-author](specification-author.md), but reviews
a specification however it was written.

<!-- generated:concrete-examples:start -->

## Concrete example

**Verified by:** [routing prompt fixture](https://github.com/gautampachnanda101/agent-skills/blob/main/tests/routing-prompts.json), the routing regression check, [behavior eval](https://github.com/gautampachnanda101/agent-skills/blob/main/skills/specification-review/evals/evals.json), [recorded behavior: 1/3 runs passed; transcript: clean-spec](https://github.com/gautampachnanda101/agent-skills/blob/main/skills/specification-review/tests/agent-transcripts/clean-spec.json).

### Prompt

> Review this spec and sign off or tell me what is missing

### Expected result

Verdict not ready; findings for the role contradiction, the vague R-2, AC-2 without Then, uncovered R-3, missing non-goals, and the 10,000-row claim that contradicts 200,000-row reports.

<!-- generated:concrete-examples:end -->
