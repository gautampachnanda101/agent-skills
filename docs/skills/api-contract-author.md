# api-contract-author

**Version 1.0.4 · [`SKILL.md`](https://github.com/gautampachnanda101/agent-skills/blob/main/skills/api-contract-author/SKILL.md) · plugin name `agent-skills:api-contract-author`**

Design an evidence-backed API contract in the repository's existing format.
The skill captures authentication, authorization, operations, inputs, outputs,
errors, pagination, idempotency, versioning, examples, and migration implications.

Use from [Architect](../roles/architect.md) or [Developer](../roles/developer.md).
The entry point is [`skills/api-contract-author/SKILL.md`](https://github.com/gautampachnanda101/agent-skills/blob/main/skills/api-contract-author/SKILL.md).

<!-- generated:concrete-examples:start -->

## Concrete example

**Verified by:** [routing prompt fixture](https://github.com/gautampachnanda101/agent-skills/blob/main/tests/routing-prompts.json), the routing regression check, [behavior eval](https://github.com/gautampachnanda101/agent-skills/blob/main/skills/api-contract-author/evals/evals.json), [recorded behavior: 3/3 runs passed; transcript: contract](https://github.com/gautampachnanda101/agent-skills/blob/main/skills/api-contract-author/tests/agent-transcripts/contract.json).

### Prompt

> Write the OpenAPI contract for this approved endpoint

### Expected result

An evidence-backed API contract with status, fields, errors, auth, and examples.

<!-- generated:concrete-examples:end -->
