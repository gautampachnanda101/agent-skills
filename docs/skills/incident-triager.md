# incident-triager

**Version 1.0.3 · [`SKILL.md`](https://github.com/gautampachnanda101/agent-skills/blob/main/skills/incident-triager/SKILL.md) · plugin name `agent-skills:incident-triager`**

Triage an incident from supplied evidence, separate confirmed facts from
inference, report conflicts and unknowns, and propose safe read-only checks.
The skill never executes a remediation or runbook.

Use from [Operations](../roles/operations.md) or [Security](../roles/security.md).
The entry point is [`skills/incident-triager/SKILL.md`](https://github.com/gautampachnanda101/agent-skills/blob/main/skills/incident-triager/SKILL.md).

<!-- generated:concrete-examples:start -->

## Concrete example

**Verified by:** [routing prompt fixture](https://github.com/gautampachnanda101/agent-skills/blob/main/tests/routing-prompts.json), the routing regression check, [behavior eval](https://github.com/gautampachnanda101/agent-skills/blob/main/skills/incident-triager/evals/evals.json), [recorded behavior: 3/3 runs passed; transcript: triage](https://github.com/gautampachnanda101/agent-skills/blob/main/skills/incident-triager/tests/agent-transcripts/triage.json).

### Prompt

> Triage this incident from the supplied logs and alerts

### Expected result

A timestamped evidence timeline, scope, hypotheses, conflicting evidence, and safe read-only checks.

<!-- generated:concrete-examples:end -->
