# Using the skills

Open the repository in your assistant and ask for a skill by name. Start with
the prompts for each skill, then see the longer catalog examples.

In this page:

- [A prompt for each skill](#a-prompt-for-each-skill)
- [Catalog a single repository](#catalog-a-single-repository)
- [Repository onboarding in one prompt](#repository-onboarding-in-one-prompt)
- [Account-wide configuration](#account-wide-configuration)
- [Extend an existing catalog](#extend-an-existing-catalog)
- [Fast path: one prompt, every decision](#fast-path-one-prompt-every-decision)
- [What a complete result looks like](#what-a-complete-result-looks-like)
- [Your repository's rules](#your-repositorys-rules)
- [Boundaries to expect](#boundaries-to-expect)
- [Assistant skill documentation](#assistant-skill-documentation)

## A prompt for each skill

| Skill | Ask |
| --- | --- |
| [backstage-catalog-builder](skills/backstage-catalog-builder.md) | "Use the backstage-catalog-builder skill to create a Backstage catalog for this repository." |
| [peer-code-review](skills/peer-code-review.md) | "Review this pull request using the peer-code-review skill." |
| [documentation-review](skills/documentation-review.md) | "Review this README with the documentation-review skill." |
| [documentation-author](skills/documentation-author.md) | "Write the getting-started guide for this repository using the documentation-author skill." |
| [skill-correction](skills/skill-correction.md) | "The peer-code-review skill approved a change with failing tests; here is the transcript. Fix the skill with skill-correction." |
| [decision-record-author](skills/decision-record-author.md) | "Write a decision record for moving payment updates from polling to webhooks; the discussion is in notes/webhooks.md." |
| [specification-author](skills/specification-author.md) | "Write a spec for adding CSV export to the reports page." |
| [specification-review](skills/specification-review.md) | "Review the spec in docs/specs/csv-export.md before we build it." |
| [architecture-evidence-review](skills/architecture-evidence-review.md) | "Check the architecture description in docs/architecture.md against the code." |
| [architecture-design-review](skills/architecture-design-review.md) | "Review the design in docs/design/order-notifications.md before we build it." |
| [architecture-change-impact](skills/architecture-change-impact.md) | "What does the change in docs/changes/discount-code.md touch that the request does not name?" |
| [architecture-drift-review](skills/architecture-drift-review.md) | "docs/architecture.md was last reviewed on 2026-06-01. Has it drifted from the code since then?" |
| [bill-of-materials-review](skills/bill-of-materials-review.md) | "Do bom/sbom.cdx.json and bom/cbom.cdx.json match what the repository actually uses?" |
| [compliance-evidence-review](skills/compliance-evidence-review.md) | "Is every claim in docs/compliance/controls.md supported by the repository?" |
| [repository-guardrails](skills/repository-guardrails.md) | "Harden this repository for AI-assisted development; preview every proposed file first." |
| [repository-instructions-author](skills/repository-instructions-author.md) | "Create AGENTS.md from this repository. Cite the evidence for every command and convention." |
| [grounded-question-answering](skills/grounded-question-answering.md) | "Using the supplied implementation, RFC, and API reference, explain what happens and cite every claim." |
| [test-plan-author](skills/test-plan-author.md) | "Write a test plan for the account-merge spec in docs/specs/merge-accounts.md." |
| [security-review](skills/security-review.md) | "Do a security review of the latest commit before I merge it." |
| [change-plan-author](skills/change-plan-author.md) | "Plan the work for the CSV export spec as a sequence of reviewable changes." |
| [change-implementer](skills/change-implementer.md) | "Implement step 2 of plans/csv-export.md." |
| [release-notes-author](skills/release-notes-author.md) | "Draft the release notes for orders-api 1.5.0." |
| [ci-workflow-review](skills/ci-workflow-review.md) | "Review our GitHub Actions workflows for problems before we enable them on forks." |
| [infrastructure-change-review](skills/infrastructure-change-review.md) | "Review the latest infrastructure commit before we merge it." |
| [infrastructure-change-author](skills/infrastructure-change-author.md) | "Add an S3 bucket for the orders service's application logs in infra/logs.tf." |

The four review skills (`peer-code-review`, `security-review`,
`documentation-review`, and `specification-review`) report findings and
change nothing. The other skills read the repository, suggest what to do,
and write only after you confirm, except `infrastructure-change-author`,
which writes the change you asked for on your branch for review, and asks
first only when the change would lose data. The rest of this page covers
`backstage-catalog-builder`.

## Catalog a single repository

The smallest useful request:

> Use the backstage-catalog-builder skill to create a Backstage catalog for
> this repository.

To start from a URL and existing organization conventions, ask from an IDE or
a CLI assistant:

> Use backstage-catalog-builder to onboard `https://github.com/OWNER/SERVICE`.
> Read `https://github.com/OWNER/PLATFORM-CATALOG` as our existing Backstage
> configuration. Inspect CI, Terraform, APIs and docs; suggest changes to
> existing catalog and MkDocs files before writing. Ask before optional
> Renovate extraction or installing tools.

Either URL may instead be a local path. If the supplied repository's role is
unclear, the wizard inspects it and asks whether it is the target, the
configuration source, or both. Its proposal distinguishes infrastructure
definitions from actual deployed resources.

## Repository onboarding in one prompt

After [installing the skill](installation.md#install-with-npx), paste this
prompt into an IDE or CLI assistant. Replace the organization configuration
path with your actual checkout or repository URL:

> Use backstage-catalog-builder. The target service repository is
> `https://github.com/OWNER/SERVICE`; use
> `./platform-catalog` as the existing organization Backstage configuration.
> Inspect both sources before asking questions. Discover ownership, service
> boundaries, CI and reusable workflows, Terraform and other infrastructure,
> API contracts, and existing documentation. Suggest evidence-backed additions
> or corrections to existing catalog descriptors and MkDocs sites, preserving
> identities, custom metadata, file names and hand-written pages.
> Propose a persistent output directory if a checkout is needed. Show the
> proposed files, entities, relationships, confidence and unresolved decisions
> together, and ask me to approve the proposal before writing.
> After approval, create missing catalog-info.yaml, MkDocs configuration and
> documentation pages where justified, and update existing ones rather than
> duplicating them. Run the descriptor and TechDocs checks and build the docs
> if an approved builder is available. Report blockers and validation evidence.
> Ask separately before optional Renovate extraction, downloads, plugin
> installation, publishing, app changes or catalog registration.

The service URL and configuration path are placeholders; replace both with
your own sources. The configuration source is separate from the service.
A custom descriptor name or an existing `mkdocs.yaml` is preserved;
`catalog-info.yaml` and `mkdocs.yml` are the defaults only for new files.
A proposal approval does not grant permission to publish or change live
infrastructure.

No particular assistant command is required: the skill runs inside the
assistant you use. The npm command installs the skill files; it does not
run an assistant, generate a catalog by itself, or install Renovate.

For GitHub App discovery, add:

> Inspect our existing Backstage GitHub App integration and installed versions
> without reading secret values. Distinguish repository access, catalog
> discovery, webhooks and user sign-in. Use version-matched official
> documentation to propose the smallest configuration and permission changes.
> Ask before writing configuration, creating or installing an app, changing
> permissions, handling credentials, or testing remote access. Report blocked
> documentation and unverified capabilities rather than guessing.

## Account-wide configuration

For an organization or user account, ask for the full scope up front:

> Use backstage-catalog-builder for `https://github.com/OWNER`. Discover all
> eligible repositories, generate missing catalog entries from their files,
> preserve existing metadata, and configure my local Backstage app. Include
> supported APIs, infrastructure, ownership and documentation. Confirm scope
> and missing decisions once, then verify catalog coverage and persistence.

## Extend an existing catalog

To build on configuration that already exists, point the skill at it:

> Use backstage-catalog-builder against my existing entity configuration at
> ./platform-catalog (descriptors plus the app-config catalog.locations), then
> onboard repo `https://github.com/OWNER/NEW-SERVICE` and register the new
> descriptors with my Backstage at `https://backstage.example.com`, reading the
> token from the BACKSTAGE_TOKEN environment variable.

## Fast path: one prompt, every decision

Each decision the skill would otherwise ask about can be supplied up front.
A fully specified prompt skips the interactive round of questions:

> Use backstage-catalog-builder. Sources: this repository plus
> `https://github.com/OWNER/ORG-CATALOG`, which holds our existing descriptors
> and the app-config with catalog.locations. Extend that configuration:
> onboard any missing repos from `https://github.com/OWNER`, add justified APIs
> and ownership, and generate TechDocs for new services. Write the bundle to
> ./platform-catalog and merge the locations into its app-config. My Backstage
> runs at `https://backstage.example.com` (token in the BACKSTAGE_TOKEN
> environment variable): dry-run the new locations, then register them.
> Confirm the proposal once, then carry it through every selected repository.

The token is referenced by name, never pasted. The skill asks for an
environment-variable name, a credential-file path, or the host's secret
mechanism, never a token value. Follow the same rule in a fast-path prompt.

## What a complete result looks like

The intended result is a usable configuration bundle, not just a repository
list or discovery plugin:

- each approved repository inspected and either represented by justified
  entities or reported with a specific blocker;
- locations, approved organization data, app configuration, and an
  expected-entity inventory assembled together;
- ingestion verified when access permits.

Inspection covers actions/CI, teams and organization metadata, documentation
and ADRs, API contracts, infrastructure, and technical-insight evidence.
Plugin configuration is derived from discovered capabilities and approved
policies, not guessed annotations or scores. The detailed workflow lives in
[configuration-delivery.md](https://github.com/gautampachnanda101/agent-skills/blob/main/skills/backstage-catalog-builder/configuration-delivery.md).

## Your repository's rules

The review and author skills follow the rules in the repository you open,
not this one. Before they start, they open each of these files that exists:
`AGENTS.md`, `CONTRIBUTING.md`, `CLAUDE.md`, `GEMINI.md`,
`.github/copilot-instructions.md`, `.cursor/rules/`, `.kiro/steering/`,
`.windsurfrules`, and `.clinerules`. Your assistant may load some of these
for you, but the skills do not rely on it.

| When your rule | The skill |
| --- | --- |
| Covers something the skill has no default for | Follows it, and a review reports a change that breaks it |
| Differs from the skill's default, such as how to address the reader | Follows your rule, tells you, gives its own default and why, and lets you choose |
| Asks it to drop a limit, such as writing before you confirm or editing during a review | Keeps the limit and tells you which rule it did not follow |

An instruction file your assistant loads itself, such as `CLAUDE.md` in
Claude Code, counts as your instruction and can outrank a skill. To hold a
limit whatever that file says, add an `ask` rule; see
[Make a skill's rules hard](hard-rules.md).

## Boundaries to expect

- Supplying existing entity configuration (paths, a repository, or a catalog
  endpoint) is the starting question; the token value itself is never
  requested.
- Creating local descriptors and registering them with Backstage are separate
  steps.
- If the skill is not found, check the destination, the active assistant or
  agent, and its skill permissions or settings.
- Discovery and available capabilities depend on the assistant and its
  configuration; compatibility has not been verified in every client.

## Assistant skill documentation

- [VS Code Agent Skills](https://code.visualstudio.com/docs/agent-customization/agent-skills)
- [GitHub Copilot CLI Agent Skills](https://docs.github.com/en/copilot/how-tos/copilot-cli/customize-copilot/add-skills)
- [Kiro Agent Skills](https://kiro.dev/docs/skills/)
- [OpenCode Skills](https://opencode.ai/docs/skills/)
- [Claude Code Skills](https://code.claude.com/docs/en/skills)
- [OpenAI Codex Skills](https://developers.openai.com/codex/skills/)
- [Gemini CLI Agent Skills](https://geminicli.com/docs/cli/skills/)
- [Cursor Agent Skills](https://cursor.com/docs/skills)
- [Windsurf Cascade Skills](https://docs.windsurf.com/windsurf/cascade/skills)
- [Cline Skills](https://docs.cline.bot/customization/skills)

<!-- generated:concrete-examples:start -->

## Concrete, evidence-linked examples

The public prompt patterns below come from the repository's routing fixture.
“Behavior eval” means a checked eval contract exists; “recording” means a
saved assistant/model transcript also exists. A routing-only row is not a
claim of behavior proof.

| Skill | Concrete prompt | Evidence |
| --- | --- | --- |
| [backstage-catalog-builder](skills/backstage-catalog-builder.md) | `Onboard this repo to our Backstage portal and set up the catalog entry` | routing + behavior eval + recording |
| [change-implementer](skills/change-implementer.md) | `Implement step 3 of the change plan` | routing + behavior eval + recording |
| [change-plan-author](skills/change-plan-author.md) | `Split this feature into small pull requests in a sensible order` | routing + behavior eval + recording |
| [ci-workflow-review](skills/ci-workflow-review.md) | `Audit our GitHub Actions workflows for security problems` | routing + behavior eval + recording |
| [decision-record-author](skills/decision-record-author.md) | `Write an ADR for moving from REST to gRPC` | routing + behavior eval + recording |
| [documentation-author](skills/documentation-author.md) | `Write a getting-started tutorial for this library` | routing + behavior eval + recording |
| [documentation-review](skills/documentation-review.md) | `Review our docs site and tell me what is wrong with it` | routing + behavior eval + recording |
| [grounded-question-answering](skills/grounded-question-answering.md) | `Answer from these three files only, and cite where each claim comes from` | routing + behavior eval + recording |
| [infrastructure-change-author](skills/infrastructure-change-author.md) | `Add an S3 bucket to our Terraform with safe defaults` | routing + behavior eval + recording |
| [infrastructure-change-review](skills/infrastructure-change-review.md) | `Review this Terraform pull request for data loss risks` | routing + behavior eval + recording |
| [peer-code-review](skills/peer-code-review.md) | `Review my pull request` | routing + behavior eval + recording |
| [release-notes-author](skills/release-notes-author.md) | `Draft the release notes for version 2.4` | routing + behavior eval + recording |
| [repository-guardrails](skills/repository-guardrails.md) | `Set up assistant permissions so edits ask first and pushes are denied` | routing + behavior eval + recording |
| [repository-instructions-author](skills/repository-instructions-author.md) | `Create an AGENTS.md for this repository` | routing + behavior eval + recording |
| [security-review](skills/security-review.md) | `Security review this pull request` | routing + behavior eval + recording |
| [skill-correction](skills/skill-correction.md) | `The skill skipped the confirmation step; turn that into a failing eval and fix it` | routing + behavior eval + recording |
| [specification-author](skills/specification-author.md) | `Write a spec for the new export feature` | routing + behavior eval + recording |
| [specification-review](skills/specification-review.md) | `Review this spec and sign off or tell me what is missing` | routing + behavior eval + recording |
| [test-plan-author](skills/test-plan-author.md) | `Plan the tests for this spec` | routing + behavior eval + recording |
| [api-contract-author](skills/api-contract-author.md) | `Write the OpenAPI contract for this approved endpoint` | routing + behavior eval + recording |
| [schema-modeler](skills/schema-modeler.md) | `Model the database schema for account merging` | routing + behavior eval + recording |
| [threat-modeler](skills/threat-modeler.md) | `Create a design threat model for this architecture` | routing + behavior eval + recording |
| [incident-triager](skills/incident-triager.md) | `Triage this incident from the supplied logs and alerts` | routing + behavior eval + recording |
| [accessibility-review](skills/accessibility-review.md) | `Audit this page against WCAG 2.2 AA` | routing + behavior eval + recording |
| [architecture-evidence-review](skills/architecture-evidence-review.md) | `Is our architecture description backed by the code?` | routing + behavior eval + recording |
| [architecture-design-review](skills/architecture-design-review.md) | `Review this proposed design before we build it` | routing + behavior eval + recording |
| [architecture-change-impact](skills/architecture-change-impact.md) | `What does this change request touch that it does not name?` | routing + behavior eval + recording |
| [architecture-drift-review](skills/architecture-drift-review.md) | `Has our architecture doc drifted from the code since it was last reviewed?` | routing + behavior eval + recording |
| [bill-of-materials-review](skills/bill-of-materials-review.md) | `Does our SBOM match the lockfile?` | routing + behavior eval + recording |
| [compliance-evidence-review](skills/compliance-evidence-review.md) | `Are the claims in our controls table supported by evidence in the repository?` | routing + behavior eval + recording |

<!-- generated:concrete-examples:end -->
