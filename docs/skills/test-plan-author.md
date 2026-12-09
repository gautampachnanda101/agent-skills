# test-plan-author

**Version 1.1.1 · [`SKILL.md`](https://github.com/gautampachnanda101/agent-skills/blob/main/skills/test-plan-author/SKILL.md) · plugin name `agent-skills:test-plan-author`**

Plans the tests that prove a change does what its specification says. Every
acceptance criterion gets at least one test, with negative, error, and
boundary cases where the criterion calls for them. It works from the
specification, never from the implementation, so code written to the wrong
requirement cannot pass tests derived from that code. When asked, it writes
the failing tests first and confirms they fail for the right reason.

## What ships

| File | Purpose |
| --- | --- |
| [`SKILL.md`](https://github.com/gautampachnanda101/agent-skills/blob/main/skills/test-plan-author/SKILL.md) | Find the criteria, plan, write failing tests first, check |
| [`scripts/check-test-plan.mjs`](https://github.com/gautampachnanda101/agent-skills/blob/main/skills/test-plan-author/scripts/check-test-plan.mjs) | With `--spec`, fails when a criterion has no test; also checks levels, negative and boundary tests, and placeholders |
| [`evals/`](https://github.com/gautampachnanda101/agent-skills/tree/main/skills/test-plan-author/evals) | Reply and behaviour eval cases |

## Use it

> Write a test plan for the account-merge spec in docs/specs/merge-accounts.md.

With no specification, it asks for the acceptance criteria first. It pairs
with [specification-author](specification-author.md).

<!-- generated:concrete-examples:start -->

## Concrete example

**Verified by:** [routing prompt fixture](https://github.com/gautampachnanda101/agent-skills/blob/main/tests/routing-prompts.json), the routing regression check, [behavior eval](https://github.com/gautampachnanda101/agent-skills/blob/main/skills/test-plan-author/evals/evals.json), [recorded behavior: pass rate unmeasured; transcript: failing-tests-first](https://github.com/gautampachnanda101/agent-skills/blob/main/skills/test-plan-author/tests/agent-transcripts/failing-tests-first.json).

### Prompt

> Plan the tests for this spec

### Expected result

A table with a test for every acceptance criterion, negative tests for the role and dispute rules, boundary tests at 30 and 31 days, and a note that the code does not check disputes.

<!-- generated:concrete-examples:end -->
