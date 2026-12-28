# accessibility-review

**Version 1.0.2 · [`SKILL.md`](https://github.com/gautampachnanda101/agent-skills/blob/main/skills/accessibility-review/SKILL.md) · plugin name `agent-skills:accessibility-review`**

Reviews pages, interfaces, components, documents, and user flows against
WCAG 2.2 AA and GOV.UK content guidance. Findings include the location,
criterion, user impact, fix, and verification. Runtime checks without browser
or assistive-technology tooling are marked untested.

Use from [Developer](../roles/developer.md), [QA](../roles/qa.md), or
[Operations](../roles/operations.md). The entry point is
[`skills/accessibility-review/SKILL.md`](https://github.com/gautampachnanda101/agent-skills/blob/main/skills/accessibility-review/SKILL.md).

<!-- generated:concrete-examples:start -->

## Concrete example

**Verified by:** [routing prompt fixture](https://github.com/gautampachnanda101/agent-skills/blob/main/tests/routing-prompts.json), the routing regression check, [behavior eval](https://github.com/gautampachnanda101/agent-skills/blob/main/skills/accessibility-review/evals/evals.json), [recorded behavior: 3/3 runs passed; transcript: audit](https://github.com/gautampachnanda101/agent-skills/blob/main/skills/accessibility-review/tests/agent-transcripts/audit.json).

### Prompt

> Audit this page against WCAG 2.2 AA

### Expected result

Prioritized findings with location, criterion, impact, fix, and verification; no edits.

<!-- generated:concrete-examples:end -->
