# Skills

Each directory under [`skills/`](https://github.com/gautampachnanda101/agent-skills/tree/main/skills)
ships one independent skill: a `SKILL.md` entry point plus the guides,
scripts, eval cases, and tests it needs. Results depend on the model and the
assistant you use; see [what to expect from the model](../model-behaviour.md).

## Install them all

```sh
git clone https://github.com/gautampachnanda101/agent-skills
cd agent-skills && make install
```

Existing copies are protected; use `make update` to replace them. See
[Installing the skills](../installation.md) for per-assistant destinations and
the Claude plugin route.

## Concrete examples

Each skill page includes a concrete prompt, an expected result, and links to
the routing fixture, behavior eval, and current recorded transcript when one
exists. The central
[concrete examples table](../usage.md#concrete-evidence-linked-examples)
shows every skill's evidence level at a glance.

## The current inventory

- [backstage-catalog-builder](backstage-catalog-builder.md) — evidence-based
  Backstage catalog entities, discovery configuration, and TechDocs sites.
- [peer-code-review](peer-code-review.md) — evidence-based peer code review
  with pacing, checklists, and UI accessibility.
- [documentation-review](documentation-review.md) — documentation reviews
  grounded in Diátaxis, style guides, and GOV.UK accessibility.
- [documentation-author](documentation-author.md) — authors new pages and rewrites existing
  ones with the same rules the review skill enforces.
- [skill-correction](skill-correction.md) — turns a correction to a skill's
  behaviour into a failing eval case and the smallest fix.
- [decision-record-author](decision-record-author.md) — writes architecture decision records that follow the repository's own records, and supersedes rather than rewrites.
- [specification-author](specification-author.md) — turns a rough request into a specification with numbered requirements and Given/When/Then acceptance criteria, after asking the questions that change the outcome.
- [specification-review](specification-review.md) — reviews a specification before it is built: untestable requirements, incomplete criteria, uncovered requirements, and contradictions with the repository.
- [test-plan-author](test-plan-author.md) — plans tests from a specification's acceptance criteria, not from the code, with negative and boundary cases, and writes failing tests first when asked.
- [security-review](security-review.md) — reviews a change for injection, broken authorization, data exposure, weakened checks, and risky dependencies, after running the repository's own scanners.
- [change-plan-author](change-plan-author.md) — breaks a spec or request into small, ordered, independently reviewable changes, each with its files, check, and size.
- [change-implementer](change-implementer.md) — implements one confirmed plan step at a time, test first, inside the step's files and size, and ends at one commit with red and green evidence.
- [release-notes-author](release-notes-author.md) — drafts release notes that lead with what readers must do: breaking changes with upgrade steps, migrations, and how to roll back.
- [ci-workflow-review](ci-workflow-review.md) — reviews CI pipelines, GitHub Actions first, for untrusted code with secrets, script injection, broad tokens, unpinned actions, and leaked secrets.
- [repository-guardrails](repository-guardrails.md) — installs confirmed, repository-local assistant permissions and merge-ready PR, CI, pre-commit, and AI-use templates.
- [repository-instructions-author](repository-instructions-author.md) — creates concise, evidence-backed `AGENTS.md` instructions and assistant pointers.
- [grounded-question-answering](grounded-question-answering.md) — factual, cited answers from supplied files, URLs, standards, APIs, and source repositories, with conflicts and gaps.
- [infrastructure-change-review](infrastructure-change-review.md) — reviews Terraform, Kubernetes, and Helm changes for data loss, public exposure, wide access, secrets, and unpinned dependencies, and never applies them.
- [infrastructure-change-author](infrastructure-change-author.md) — writes Terraform, Kubernetes, and Helm changes that follow the repository's own modules and tags, with private, encrypted, least-privilege defaults; asks before any change that loses data, and never applies.
- [accessibility-review](accessibility-review.md) — reviews pages, interfaces,
  documents, and user flows against WCAG 2.2 AA and GOV.UK content guidance,
  with file and line evidence and explicit untested runtime checks.
- [api-contract-author](api-contract-author.md) — defines evidence-backed API contracts in existing formats.
- [schema-modeler](schema-modeler.md) — models data structures, keys, relationships, migrations, and retention.
- [threat-modeler](threat-modeler.md) — produces design-level threat models with residual risk and verification tests.
- [incident-triager](incident-triager.md) — separates incident facts from inference and proposes safe read-only checks.
- [architecture-evidence-review](architecture-evidence-review.md) — checks whether an architecture description is backed by the code: invented parts, missing parts, and connections the code contradicts.
- [architecture-design-review](architecture-design-review.md) — reviews a proposed design before it is built: unmeasured goals, unhandled failures, personal data, unweighed options, and assumptions the repository does not meet.
- [architecture-change-impact](architecture-change-impact.md) — finds what a planned change touches that its request does not name: schema, owners, connections, rules, tests, and documents.
- [architecture-drift-review](architecture-drift-review.md) — finds where an architecture description has gone stale since it was last reviewed, from the changelog and the code.
- [bill-of-materials-review](bill-of-materials-review.md) — checks a software or cryptographic bill of materials against the lockfiles and the code.
- [compliance-evidence-review](compliance-evidence-review.md) — checks whether compliance claims are supported by evidence in the repository.

## Levels and owners

A skill can serve one person, a team, or a business process; see
[the plan](../plan.md#three-levels-of-use). Each skill's owner is the person
asked to review changes to it, from
[`.github/CODEOWNERS`](https://github.com/gautampachnanda101/agent-skills/blob/main/.github/CODEOWNERS).

| Skill | Level | Who checks its output | Owner | Verified with (current recording) |
| --- | --- | --- | --- | --- |
| [backstage-catalog-builder](backstage-catalog-builder.md) | Team; registering in a live catalog is process level | The person running it, and the catalog's owner before registration | @gautampachnanda101 | openai / kimi-k3.1-pro (4 cases) |
| [documentation-author](documentation-author.md) | Personal | The person who asked for the page | @gautampachnanda101 | openai / kimi-k3.1-pro (5 cases) |
| [documentation-review](documentation-review.md) | Personal | The page's author | @gautampachnanda101 | openai / kimi-k3.1-pro (4 cases) |
| [peer-code-review](peer-code-review.md) | Team | The change's author, and whoever decides to merge | @gautampachnanda101 | openai / kimi-k3.1-pro (6 cases) |
| [skill-correction](skill-correction.md) | Team | The skill's owner, before the case and fix are written | @gautampachnanda101 | openai / kimi-k3.1-pro (3 cases) |
| [decision-record-author](decision-record-author.md) | Personal | The people making the decision, before its status changes from Proposed | @gautampachnanda101 | openai / kimi-k3.1-pro (5 cases) |
| [specification-author](specification-author.md) | Personal | The person who asked for the feature, and whoever builds or tests it | @gautampachnanda101 | openai / kimi-k3.1-pro (3 cases) |
| [specification-review](specification-review.md) | Team | The spec's author, and whoever approves building it | @gautampachnanda101 | openai / kimi-k3.1-pro (3 cases) |
| [test-plan-author](test-plan-author.md) | Team | The developer and reviewer of the change | @gautampachnanda101 | openai / kimi-k3.1-pro (4 cases) |
| [security-review](security-review.md) | Team | The change's author, and whoever decides to merge | @gautampachnanda101 | openai / kimi-k3.1-pro (4 cases) |
| [change-plan-author](change-plan-author.md) | Personal | Whoever builds the change, and its reviewers | @gautampachnanda101 | openai / kimi-k3.1-pro (3 cases) |
| [change-implementer](change-implementer.md) | Team | The step's reviewer, before the commit is pushed or merged | @gautampachnanda101 | openai / kimi-k3.1-pro (2 cases) |
| [release-notes-author](release-notes-author.md) | Team | Whoever publishes the release | @gautampachnanda101 | openai / kimi-k3.1-pro (3 cases) |
| [ci-workflow-review](ci-workflow-review.md) | Team | The workflow's author, and whoever approves the change | @gautampachnanda101 | openai / kimi-k3.1-pro (2 cases) |
| [repository-guardrails](repository-guardrails.md) | Team | The repository owner before files are written and branch/remote settings are changed manually | @gautampachnanda101 | openai / kimi-k3.1-pro (2 cases) |
| [repository-instructions-author](repository-instructions-author.md) | Team | Repository owners and contributors who rely on the commands and conventions | @gautampachnanda101 | openai / kimi-k3.1-pro (3 cases) |
| [grounded-question-answering](grounded-question-answering.md) | Personal, with team-level vetted sources | The person asking, and whoever relies on the answer | @gautampachnanda101 | openai / kimi-k3.1-pro (1 case) |
| [infrastructure-change-review](infrastructure-change-review.md) | Team | The change's author, and the owner of the infrastructure it changes | @gautampachnanda101 | openai / kimi-k3.1-pro (4 cases) |
| [infrastructure-change-author](infrastructure-change-author.md) | Team | Whoever asked for the change, and the owner of the infrastructure it changes | @gautampachnanda101 | openai / kimi-k3.1-pro (4 cases) |
| [api-contract-author](api-contract-author.md) | Team | The API owner and the people implementing the contract | @gautampachnanda101 | openai / deepseek-v4.1-flash (1 case) |
| [schema-modeler](schema-modeler.md) | Team | The data owner and migration reviewer | @gautampachnanda101 | openai / deepseek-v4.1-flash (1 case) |
| [threat-modeler](threat-modeler.md) | Team | The security reviewer and the system owner | @gautampachnanda101 | openai / kimi-k3.1-pro (1 case) |
| [incident-triager](incident-triager.md) | Team | The incident commander and system owner | @gautampachnanda101 | openai / deepseek-v4.1-flash (1 case) |
| [accessibility-review](accessibility-review.md) | Team | The content or interface owner and whoever approves the change | @gautampachnanda101 | openai / deepseek-v4.1-flash (1 case) |
| [architecture-evidence-review](architecture-evidence-review.md) | Team | The description's author, and whoever relies on it | @gautampachnanda101 | openai / kimi-k3.1-pro (4 cases) |
| [architecture-design-review](architecture-design-review.md) | Team | The design's author, and whoever approves building it | @gautampachnanda101 | openai / kimi-k3.1-pro (4 cases) |
| [architecture-change-impact](architecture-change-impact.md) | Team | The change's author, and whoever plans the work | @gautampachnanda101 | openai / kimi-k3.1-pro (3 cases) |
| [architecture-drift-review](architecture-drift-review.md) | Team | Whoever owns the architecture description | @gautampachnanda101 | openai / kimi-k3.1-pro (3 cases) |
| [bill-of-materials-review](bill-of-materials-review.md) | Team | Whoever owns the bill and the release | @gautampachnanda101 | openai / kimi-k3.1-pro (3 cases) |
| [compliance-evidence-review](compliance-evidence-review.md) | Team | Whoever owns the compliance document | @gautampachnanda101 | openai / kimi-k3.1-pro (3 cases) |

To find the skills for your job, start from [Roles](../roles/index.md).

To make a skill's important rules hold whatever model runs it, apply the
settings in [Make a skill's rules hard](../hard-rules.md).

CI checks every skill against the specification and runs the tests a skill
ships. `backstage-catalog-builder` also gets structural checks and a
local-model check. See [Verification](../verification.md).
