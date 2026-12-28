# backstage-catalog-builder

**Version 1.5.2 · [`SKILL.md`](https://github.com/gautampachnanda101/agent-skills/blob/main/skills/backstage-catalog-builder/SKILL.md) · plugin name `agent-skills:backstage-catalog-builder`**

Scans a GitHub organization, user account, single repository, or selected
paths and produces evidence-based open-source Backstage catalog entities,
discovery configuration, and a persistent configuration bundle. Builds on
what you already have: descriptor or app-config paths and repositories, or a
running Backstage catalog API endpoint with a securely held token.
Its repository-first wizard reads CI, infrastructure, existing descriptors,
documentation and an optional separate organization configuration source.
Optional Renovate CLI extraction requires approval and is not a catalog model.
For Backstage package workspaces, the skill can also use an already-installed,
lockfile-resolved `@backstage/repo-tools` CLI to preview or check generated
package descriptors. It distinguishes that package-maintenance tool from the
normal `backstage-cli repo` lifecycle commands, requires approval before
downloads or writes, and still validates generated files independently.
For GitHub App integrations, the wizard discovers existing wiring and versions
before proposing configuration. App creation, installation, permission changes,
and remote access tests need explicit authorization; credentials stay outside
generated files. Exact configuration and permissions require version-matched
sources, including the
[official GitHub Apps guide](https://backstage.io/docs/integrations/github/github-apps/).

## Grounded in

- [Backstage descriptor format](https://backstage.io/docs/features/software-catalog/descriptor-format/),
  catalog configuration, and the catalog API — the default name rules it
  enforces come from the documentation
- The [Backstage plugin directory](https://backstage.io/plugins/) and the
  [`backstage/community-plugins`](https://github.com/backstage/community-plugins)
  workspace repository for plugin discovery
- Agent Skills [evaluating-skills](https://agentskills.io/skill-creation/evaluating-skills)
  guidance for its shipped eval cases

## What ships with the skill

| Path | Role |
| --- | --- |
| [`SKILL.md`](https://github.com/gautampachnanda101/agent-skills/blob/main/skills/backstage-catalog-builder/SKILL.md) | Instructions and rules, loaded when a task matches |
| [`repository-wizard.md`](https://github.com/gautampachnanda101/agent-skills/blob/main/skills/backstage-catalog-builder/repository-wizard.md), `configuration-delivery.md`, `discover-sources.md`, `mcp-workflow.md`, `plugin-integration.md`, `scope-and-modeling.md`, `suggest-from-evidence.md`, `techdocs-mkdocs.md`, `verify-and-report.md` | Loaded on demand per workflow |
| [`scripts/check-descriptors.mjs`, `check-techdocs.mjs`](https://github.com/gautampachnanda101/agent-skills/tree/main/skills/backstage-catalog-builder/scripts) | Zero-dependency structural checkers with `--json` |
| [`evals/evals.json`](https://github.com/gautampachnanda101/agent-skills/blob/main/skills/backstage-catalog-builder/evals/evals.json) | Eval prompts and checker-backed assertions |
| [`tests/`](https://github.com/gautampachnanda101/agent-skills/tree/main/skills/backstage-catalog-builder/tests) | Descriptor, TechDocs, and output-contract suites with fixtures, plus the TechDocs/MkDocs documentation site |

## Verify it

```sh
node skills/backstage-catalog-builder/scripts/check-descriptors.mjs catalog-info.yaml
make skill-llm-verify
```

CI runs the evals with the skill, and those runs must pass. It also replays
them without the skill to record a baseline, which never fails the run. A
separate job runs the TechDocs checker over public repositories.

## Use it

> Use the backstage-catalog-builder skill to create a Backstage catalog for
> this repository.

Prompt examples and a fast path are in
[Using the skills](../usage.md#repository-onboarding-in-one-prompt).
The one-prompt example accepts a service repository URL plus a separate
organization configuration source, inspects CI and infrastructure, and
asks for confirmation before generating or updating catalog and TechDocs files.

<!-- generated:concrete-examples:start -->

## Concrete example

**Verified by:** [routing prompt fixture](https://github.com/gautampachnanda101/agent-skills/blob/main/tests/routing-prompts.json), the routing regression check, [behavior eval](https://github.com/gautampachnanda101/agent-skills/blob/main/skills/backstage-catalog-builder/evals/evals.json), [recorded behavior: pass rate unmeasured; transcript: check-descriptor](https://github.com/gautampachnanda101/agent-skills/blob/main/skills/backstage-catalog-builder/tests/agent-transcripts/check-descriptor.json).

### Prompt

> Onboard this repo to our Backstage portal and set up the catalog entry

### Expected result

A read-first proposal that distinguishes @backstage/cli repo commands from @backstage/repo-tools, uses the locally resolved repo-tools version, previews generate-catalog-info without writes, limits it to Backstage package descriptors, and keeps generation, validation, registration and ingestion as separate outcomes.

<!-- generated:concrete-examples:end -->
