# Architect

Shape how the system fits together, and record why.

## Skills

| Skill | Reads | Produces |
| --- | --- | --- |
| [decision-record-author](../skills/decision-record-author.md) | The options and their trade-offs | A decision record that supersedes rather than rewrites |
| [specification-review](../skills/specification-review.md) | A specification, and the code it touches | Contradictions between the spec and the system |
| [architecture-evidence-review](../skills/architecture-evidence-review.md) | An architecture description, and the code | Invented parts, missing parts, and connections the code contradicts |
| [architecture-design-review](../skills/architecture-design-review.md) | A proposed design, and the code it touches | Unmeasured goals, unhandled failures, data exposure, and assumptions the repository does not meet |
| [architecture-change-impact](../skills/architecture-change-impact.md) | A change request or plan, and the code it touches | Schema, owners, connections, rules, tests, and documents the request does not name |
| [architecture-drift-review](../skills/architecture-drift-review.md) | An architecture description with a review date, the changelog, and the code | Statements that are no longer true, parts no longer described, and parts that were removed |
| [bill-of-materials-review](../skills/bill-of-materials-review.md) | A software or cryptographic bill of materials, the lockfiles, and the code | Components, versions, licences, and algorithms that differ from what the repository uses |
| [compliance-evidence-review](../skills/compliance-evidence-review.md) | A controls table or compliance statement, and the evidence it cites | Claims the evidence contradicts, overstates, or cannot prove |
| [backstage-catalog-builder](../skills/backstage-catalog-builder.md) | Repositories and their evidence | Catalog entities, ownership, and TechDocs, after confirmation |
| [grounded-question-answering](../skills/grounded-question-answering.md) | Supplied files, repositories, standards, RFCs, and official APIs | Cited answers that separate normative requirements, implementation evidence, and inference |
| [api-contract-author](../skills/api-contract-author.md) | Approved requirements and existing API evidence | A traceable API contract |
| [schema-modeler](../skills/schema-modeler.md) | Approved requirements and existing data models | A reviewable schema and migration implications |
| [threat-modeler](../skills/threat-modeler.md) | Architecture, data flows, identity boundaries, and dependencies | A design-level threat model with residual risk |

## What you approve

Each decision's status, and the catalog model before it is registered.

## Where the skills connect

A decision record can cite the specification it serves; the catalog shows which team owns what the decision affects.

Portable persona: [architect](../personas/architect.json). Example prompt:
`Act as the architect persona: review <design> and record the decision without approving it.`
