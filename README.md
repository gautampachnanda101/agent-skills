# agent-skills

[![Verify](https://github.com/gautampachnanda101/agent-skills/actions/workflows/verify.yml/badge.svg?branch=main)](https://github.com/gautampachnanda101/agent-skills/actions/workflows/verify.yml)
[![Docs](https://github.com/gautampachnanda101/agent-skills/actions/workflows/docs.yml/badge.svg?branch=main)](https://gautampachnanda101.github.io/agent-skills/)

Reusable [Agent Skills](https://agentskills.io/) for coding assistants. Each
[skills/](./skills/) subdirectory is one independent skill: a `SKILL.md`,
guides, scripts, and tests. The skills are designed to work across
assistants, editors, models, and operating systems, though not every client
has been tested. The skills today:

Infrastructure reviews discover candidate IaC roots and version evidence
before selecting checks, and report unsupported tools and versions explicitly.

| For | Skills |
| --- | --- |
| Deciding what to build | [`specification-author`](./skills/specification-author/SKILL.md), [`specification-review`](./skills/specification-review/SKILL.md), [`decision-record-author`](./skills/decision-record-author/SKILL.md) |
| Checking an architecture description, and reviewing a design | [`architecture-evidence-review`](./skills/architecture-evidence-review/SKILL.md), [`architecture-design-review`](./skills/architecture-design-review/SKILL.md), [`architecture-change-impact`](./skills/architecture-change-impact/SKILL.md), [`architecture-drift-review`](./skills/architecture-drift-review/SKILL.md) |
| Checking a software or cryptographic bill of materials | [`bill-of-materials-review`](./skills/bill-of-materials-review/SKILL.md) |
| Checking compliance claims against evidence | [`compliance-evidence-review`](./skills/compliance-evidence-review/SKILL.md) |
| Finding grounded answers | [`grounded-question-answering`](./skills/grounded-question-answering/SKILL.md) |
| Hardening a repository | [`repository-guardrails`](./skills/repository-guardrails/SKILL.md), [`repository-instructions-author`](./skills/repository-instructions-author/SKILL.md) |
| Building and reviewing | [`change-plan-author`](./skills/change-plan-author/SKILL.md), [`change-implementer`](./skills/change-implementer/SKILL.md), [`peer-code-review`](./skills/peer-code-review/SKILL.md), [`security-review`](./skills/security-review/SKILL.md) |
| Testing | [`test-plan-author`](./skills/test-plan-author/SKILL.md) |
| Documentation | [`documentation-author`](./skills/documentation-author/SKILL.md), [`documentation-review`](./skills/documentation-review/SKILL.md) |
| Releasing and cataloguing | [`release-notes-author`](./skills/release-notes-author/SKILL.md), [`backstage-catalog-builder`](./skills/backstage-catalog-builder/SKILL.md) |
| Infrastructure and operations | [`ci-workflow-review`](./skills/ci-workflow-review/SKILL.md), [`infrastructure-change-review`](./skills/infrastructure-change-review/SKILL.md), [`infrastructure-change-author`](./skills/infrastructure-change-author/SKILL.md) |
| Improving the skills | [`skill-correction`](./skills/skill-correction/SKILL.md) |

Each skill works on its own. A model decides how to follow a skill, so results
vary; read [what to expect from the model](https://gautampachnanda101.github.io/agent-skills/model-behaviour/).
The [Roles](https://gautampachnanda101.github.io/agent-skills/roles/)
pages show which skills each role uses, and the
[Skills section](https://gautampachnanda101.github.io/agent-skills/skills/)
describes each one.

This README is the landing page; the complete documentation lives in
[the TechDocs site](https://gautampachnanda101.github.io/agent-skills/),
built from [docs/](./docs/) and attached to the
`component:default/agent-skills` entity
([catalog-info.yaml](./catalog-info.yaml)).

## The lifecycle harness

The skills can also run as one piece of work from request to merge. A
[workflow](./docs/workflows/feature.json) lists the stages and the skill for each,
a track sets how much of it runs, and checks decide whether a stage passed, so a
stage never passes on the model's word alone. A person approves each gate, and
the writer never grades its own work. Every skill still works alone. See
[the lifecycle harness](https://gautampachnanda101.github.io/agent-skills/harness/)
and [decision 0015](./docs/decisions/0015-lifecycle-harness-loops-and-personas.md),
which is still Proposed.

## How Agent Skills work

Assistants load skills by
[progressive disclosure](https://agentskills.io/specification). A session
starts with only each skill's `name` and `description`, about 100 tokens.
The assistant reads the full `SKILL.md` when a task matches, and loads other
files only when the workflow calls for them. Per the
[specification](https://agentskills.io/specification), a skill is one
folder whose only required file is the `SKILL.md`:

```text
skill-name/
├── SKILL.md      # required: metadata + instructions
├── scripts/      # optional: executable code
├── references/   # optional: documentation
├── assets/       # optional: templates, resources
└── ...           # any additional directories — in this repo: tests/ and
                  # evals/ — loaded on demand
```

## Install

The versioned npm installer is publicly available. Install and update without
managing a checkout:

```sh
npx @gpachnanda/agent-skills@latest
npx @gpachnanda/agent-skills@latest update
```

The wizard previews destinations and installed-to-bundled versions before
confirmation. Pin an exact published package version instead of `latest`
for reproducible installs. Eligible package versions on `main` publish after
the required verification and release-evidence checks pass.

To install from a checkout, use Make and a POSIX shell. Copy every skill into
the default personal skills directories:

```sh
git clone https://github.com/gautampachnanda101/agent-skills
cd agent-skills
make install
```

Claude Code users can install through the plugin system instead:

```sh
claude plugin marketplace add gautampachnanda101/agent-skills
claude plugin install agent-skills@gautampachnanda101-agent-skills
```

Gemini CLI, Codex, and other clients of the open Agent Plugins standard can
install through their own plugin systems too, from files in this repository;
see [Installing the skills](https://gautampachnanda101.github.io/agent-skills/installation/#installing-as-a-plugin-in-other-assistants)
for what is checked and what is not.

For a Node.js-based local installation from this checkout, without Make:

```sh
npx --offline --no-install agent-skills-local
```

With no flags, a terminal wizard asks for the installation scope, assistant
directory, and one or all skills, then previews changes for confirmation.
For scripts or an explicit destination:

```sh
npx --offline --no-install agent-skills-local --dest .agents/skills --skill backstage-catalog-builder
```

The command uses the skills and their bundled templates in the current
checkout; it does not fetch updates. Alternatives, including the third-party
`npx skills` installer, are described in the installation guide.

Every destination, project-local paths, `make update`, and per-assistant
notes: [Installing the skills](https://gautampachnanda101.github.io/agent-skills/installation/).

## Use

Open a repository and ask for a skill by name. For example: *"Use the
backstage-catalog-builder skill to create a Backstage catalog for this
repository, using our existing Backstage configuration repository."* or
*"Review this pull request using the peer-code-review
skill."*

Prompts for every skill, an account-wide catalog run, and a fast path that
skips the interactive questions: [Using the skills](https://gautampachnanda101.github.io/agent-skills/usage/).
For repository-first Backstage onboarding, use the
[one-prompt example](https://gautampachnanda101.github.io/agent-skills/usage/#repository-onboarding-in-one-prompt)
with a target service URL and an organization configuration repository.

## Documentation

The [TechDocs site](https://gautampachnanda101.github.io/agent-skills/)
covers installation, prompts for each skill, roles, how the skills are
tested, how to enforce important rules outside the model, a local Backstage, and
contributing. Its home page is the table of contents. To
preview it locally, run `pip install -r docs/requirements.txt`, then
`mkdocs serve`.

## Contributing

The conventions, checks, and release process are in
[Contributing a skill](https://gautampachnanda101.github.io/agent-skills/contributing/).
Start from [`template/SKILL.md`](./template/SKILL.md), then run
`make skill-spec` to validate the skill format.

Refresh stale or missing behavior recordings from a real terminal with:

```sh
scripts/refresh-release-evidence.sh
```

The wrapper uses `vaultx` and prompts for the Ollama authenticator code. Use
`--skill`, `--case`, `--runs`, or `--parallel` to narrow or adjust a run.

The published package also exposes
`npx --package=@gpachnanda/agent-skills agent-skills-check`; for
repository-local validation, `make skill-spec` is the default.

## Support

Bug reports, questions, and ideas go to
[GitHub Issues](https://github.com/gautampachnanda101/agent-skills/issues),
the same channel the plugin's support URL points to.

## License

[Apache-2.0](./LICENSE)
