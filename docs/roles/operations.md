# Operations

Ship releases safely, and keep the catalog and docs true.

## Skills

| Skill | Reads | Produces |
| --- | --- | --- |
| [release-notes-author](../skills/release-notes-author.md) | The changelog, the merged changes, and the code | Notes with upgrade steps, migrations, and how to roll back |
| [infrastructure-change-review](../skills/infrastructure-change-review.md) | A Terraform, Kubernetes, or Helm change, and its plan | Findings rated by blast radius, a plan summary, and a rollback note; never applies |
| [infrastructure-change-author](../skills/infrastructure-change-author.md) | A request, and the repository's existing infrastructure code | A change on a branch with safe defaults, checked read-only, and a hand-over for review; never applies |
| [ci-workflow-review](../skills/ci-workflow-review.md) | CI workflow files | Findings and a verdict, without editing or running a workflow |
| [backstage-catalog-builder](../skills/backstage-catalog-builder.md) | Repositories and a running catalog | Registered entities, verified after ingestion |
| [documentation-review](../skills/documentation-review.md) | Documentation pages | Findings on accuracy, structure, and accessibility |
| [incident-triager](../skills/incident-triager.md) | Supplied logs, alerts, and timelines | Facts, hypotheses, unknowns, and safe read-only checks |
| [accessibility-review](../skills/accessibility-review.md) | Pages and user flows | Prioritized WCAG 2.2 AA and GOV.UK findings |

## What you approve

Each release, and each catalog registration.

## Where the skills connect

Release notes draw on the changelog that every skill change updates, and on decision records for the reasons behind breaking changes.

Portable persona: [operations](../personas/operations.json). Example prompt:
`Act as the operations persona: prepare the release notes and stop before publishing or deployment.`
