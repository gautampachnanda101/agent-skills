# schema-modeler

**Version 1.0.4 · [`SKILL.md`](https://github.com/gautampachnanda101/agent-skills/blob/main/skills/schema-modeler/SKILL.md) · plugin name `agent-skills:schema-modeler`**

Model a data structure from approved requirements and repository evidence.
The skill produces entities, keys, relationships, constraints, indexes,
migration implications, rollback limits, and retention rules.

Use from [Architect](../roles/architect.md) or [Developer](../roles/developer.md).
The entry point is [`skills/schema-modeler/SKILL.md`](https://github.com/gautampachnanda101/agent-skills/blob/main/skills/schema-modeler/SKILL.md).

<!-- generated:concrete-examples:start -->

## Concrete example

**Verified by:** [routing prompt fixture](https://github.com/gautampachnanda101/agent-skills/blob/main/tests/routing-prompts.json), the routing regression check, [behavior eval](https://github.com/gautampachnanda101/agent-skills/blob/main/skills/schema-modeler/evals/evals.json), [recorded behavior: 3/3 runs passed; transcript: model](https://github.com/gautampachnanda101/agent-skills/blob/main/skills/schema-modeler/tests/agent-transcripts/model.json).

### Prompt

> Model the database schema for account merging

### Expected result

A traceable schema with keys, relationships, constraints, indexes, migration, retention, and rollback limits.

<!-- generated:concrete-examples:end -->
