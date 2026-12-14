---
name: schema-modeler
description: Model data structures and persistence from approved requirements and existing code. Produce entities, keys, constraints, relationships, indexes, migration implications, and retention or deletion rules. Keep each fact traceable to a requirement or repository evidence. Use for database, event, data retention, deletion policy, or data-model design. Not for inventing data policies or applying migrations.
license: Apache-2.0
compatibility: Host assistant with file-read and file-write tools.
metadata:
  author: gautampachnanda101
  version: "1.0.4"
---

# Schema modeler

## Gotchas

- A foreign key, retention rule, or migration is not valid because it looks
  conventional; trace it to requirements or existing repository evidence.
- Do not propose a data rewrite or destructive migration merely to satisfy a
  normalized design.
- Missing data ownership or retention evidence stays unknown rather than being
  filled with a sample policy.
- When modeling a relational system, make the output explicitly include
  **Primary key**, **Foreign keys and relationships**, **Migration**, and
  **Retention** sections. Do not omit primary or foreign-key rationale.
- Name every inferred relationship by source, target, cardinality, and foreign
  key. Separate confirmed relationships from proposed ones.

Turn existing evidence into a reviewable schema and migration plan.

## Read first

1. Read the requirement and existing models, migrations, queries, tests, and data policies.
2. Record existing ownership, retention, deletion, and consistency rules.
3. Identify unknown cardinality, uniqueness, nullable fields, and migration constraints.

## Model

The artifact must include:

- entities and fields with types;
- primary, foreign, and alternate keys;
- relationships and cardinality;
- constraints and validation;
- indexes and query rationale;
- event or backward-compatibility implications;
- data migration steps and rollback limitations;
- retention and deletion behavior.

## Stop and confirm

Ask before choosing:

- canonical ownership for an ambiguous field;
- a destructive migration or data loss strategy;
- a new consistency or retention policy.

You may generate a migration design, but never apply a migration or delete data.
