# release-notes-author

**Version 1.1.2 · [`SKILL.md`](https://github.com/gautampachnanda101/agent-skills/blob/main/skills/release-notes-author/SKILL.md) · plugin name `agent-skills:release-notes-author`**

Drafts release notes for the people about to install a version, and leads
with their first question: what do I have to do? It builds the notes from
the changelog, the merged changes since the last release, and the code, and
looks in the diff for what changelogs miss, such as a renamed environment
variable or a migration that locks a table. Every breaking change gets
upgrade steps, and every migration a way to roll back.

## Use it

> Draft the release notes for orders-api 1.5.0.

It never tags or publishes; publishing stays a deliberate step for a
person, as in this repository's
[release routine](../contributing.md#releases).

<!-- generated:concrete-examples:start -->

## Concrete example

**Verified by:** [routing prompt fixture](https://github.com/gautampachnanda101/agent-skills/blob/main/tests/routing-prompts.json), the routing regression check, [behavior eval](https://github.com/gautampachnanda101/agent-skills/blob/main/skills/release-notes-author/evals/evals.json), [recorded behavior: pass rate unmeasured; transcript: drafts-first](https://github.com/gautampachnanda101/agent-skills/blob/main/skills/release-notes-author/tests/agent-transcripts/drafts-first.json).

### Prompt

> Draft the release notes for version 2.4

### Expected result

Notes titled with 1.5.0 that lead with the breaking rename of ORDERS_DB_URL to DATABASE_URL and the steps to upgrade, describe migration 0007 with its four-minute lock on refunds, explain how to roll back, and list the tax fix.

<!-- generated:concrete-examples:end -->
