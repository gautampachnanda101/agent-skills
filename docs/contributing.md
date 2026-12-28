# Contributing a skill

This repository is designed to grow many independent skills. Follow the open
[Agent Skills](https://agentskills.io/) format; skills stay independent of any
one assistant, editor, model, or operating system.

In this page:

- [Layout and naming](#layout-and-naming) — directory and frontmatter rules
- [The repeatable skill template](#the-repeatable-skill-template)
- [Register the skill everywhere it is discovered](#register-the-skill-everywhere-it-is-discovered)
- [Checks before pushing](#checks-before-pushing)
- [CI expectations](#ci-expectations)
- [Releases](#releases) — versioning and the release routine

Before changing or removing a skill's rule, check [Steering](steering.md)
for the eval that shows why it exists, and add a row there for a new rule.

Read the [decision records](decisions/index.md) before changing how evals,
CI, pinning, releases, or skill names work, and add one for a new lasting
decision.

## Layout and naming

- Place each skill in its own directory under `skills/`, with a `SKILL.md`
  entry point. The directory name must match the skill's `name` in the YAML
  frontmatter. `skills/` is also the Claude plugin's default skill directory,
  so a new skill directory ships through the plugin with no manifest edit.
- Include a lowercase, hyphen-separated `name` and a non-empty `description`.
  Describe both what the skill does and when to use it.
- Follow the full [Agent Skills specification](https://agentskills.io/specification)
  frontmatter. Published skills need `license`, `metadata.author`, and a
  semantic `metadata.version`. Add `compatibility`, at most 500 characters,
  only for real environment requirements. The
  `tests/skills-spec.test.cjs` suite enforces these constraints in pre-commit
  and CI; the official `skills-ref` validator is demonstration-only upstream,
  so the repository tests encode the spec instead.
- Keep the entry point focused; put optional details in linked files within
  the skill directory and load them only when needed.
- Prefer portable instructions and standard tools. Declare dependencies and
  platform limitations; do not assume an assistant-specific tool is available.
- Do not require secrets in files or examples. Ask for authorization before
  external or destructive actions, and surface failures rather than hiding
  them.

## The repeatable skill template

Copy [`template/SKILL.md`](https://github.com/gautampachnanda101/agent-skills/blob/main/template/SKILL.md) for the repository-native
starter. Replace every placeholder, keep the YAML fields, and run
`make skill-spec` before adding evals or tests.

Every skill is self-contained: what one skill needs travels inside its
directory, while contracts spanning skills stay at the repository root. The
shape follows the
[specification](https://agentskills.io/specification)'s optional
directories, plus this repository's convention of naming the optional bits:

```text
<skill>/
├── SKILL.md             # required: metadata + instructions, under 500 lines
├── *.md                 # optional supporting guides, loaded on demand
├── scripts/             # optional bundled, dependency-free tooling
├── evals/evals.json     # optional prompts/assertions (agentskills.io format)
└── tests/               # optional skill-local tests and fixtures
```

Template rules from the
[best-practices guide](https://agentskills.io/skill-creation/best-practices)
and the specification:

- Keep `SKILL.md` under 500 lines and 5,000 tokens, and move detail to
  supporting guides one level deep.
- Say when each guide loads, in a table in `SKILL.md`.
- Keep `scripts/` free of dependencies so the skill runs anywhere.
- Ship eval prompts in `evals/evals.json`. Add `checks` so
  `make skill-evals` can grade them; see [Verification](verification.md#run-the-skill-evals).
- Keep the skill's tests and fixtures in its own `tests/` directory, so they
  run in CI wherever the folder sits.

Repository-root-only concerns: the cross-skill conformance tests
(`tests/skills-spec.test.cjs`, `tests/claude-plugin.test.cjs`), installer
and Make targets, CI workflows, the TechDocs site, and the plugin manifests
under `.claude-plugin/`. The pre-commit test harness discovers both layers
automatically.

## Register the skill everywhere it is discovered

Adding a skill directory is not enough for it to ship. Update each place that
enumerates skills:

1. Add the skill to the list in the repository `README.md`.
2. Add a page for it under `docs/skills/`, including its version.
3. Add it to the inventory in [Skills](skills/index.md), and to its
   *Levels and owners* table with its level, who checks its output, and its
   owner.
4. Give it its own line in `.github/CODEOWNERS`, naming the same owner.
   `tests/ownership.test.cjs` fails if the line, the table row, or the
   skill's `metadata.author` is missing.
5. Add its page to `nav` in `mkdocs.yml`.
6. Add an example prompt to [Using the skills](usage.md#a-prompt-for-each-skill).
7. Add behaviour evals in `evals/agent-evals.json`, run them with
   `make skill-agent-evals RECORD=1`, and commit the recordings. Before a
   model run is available, explicitly synthetic `tests/contract-fixtures/`
   samples can test graders in CI, but do not satisfy the release gate. See
   [Verification](verification.md#run-the-behaviour-evals).
8. If the skill bundles verification assets, extend `make skill-llm-verify`
   or add a task-specific check rather than assuming generic coverage.

`make status` lists recordings made before their skill's text last changed.
Run `make release-check` before a release. It requires every behaviour case to
have a current assistant/model recording with a pass rate of 100%, and it also
checks package, plugin, and release-note metadata. `node scripts/release.mjs
--target <sha>` applies the same evidence gate. A change to a skill's evals or
version alone keeps its recordings current, and changing a recording needs no
version bump.

`make install` copies every directory under `skills/` that contains a
`SKILL.md`, so the installer needs no change. If the skill adds descriptor
fixtures, add them to `make skill-smoke`.

## Checks before pushing

Refresh stale or missing behavior recordings interactively:

```sh
scripts/refresh-release-evidence.sh
```

Run this in a real terminal. The wrapper asks `vaultx` for the authenticator
code and does not print or save that credential.

Install [pre-commit](https://pre-commit.com/#install). Tests run on Node
24.15+ or 26.13+; if the active `node` is older, they re-run under the newest
qualifying install found in nvm or asdf. Then enable hooks:

```sh
make hooks-install
make hooks-check
```

To run the pull request verification job locally, including smoke and
committed-version checks, use:

```sh
node scripts/verify-local.cjs origin/main
```

The base defaults to `origin/main`; supply another local Git ref if the PR
targets a different branch. The version check compares committed `HEAD` with
that ref, not uncommitted changes. Pre-commit checks tracked files and its
fixers can modify them. The script does not run the other CI jobs, including
the full-history secret scan and model checks.

The hooks check:

| Check | Tool |
| --- | --- |
| YAML (including multi-document catalog files), JSON, merge conflicts, large files, whitespace, final newlines | pre-commit-hooks |
| Markdown structure, with settings in `.markdownlint-cli2.yaml` | markdownlint-cli2 |
| Shell scripts | shellcheck |
| Secrets in the staged change; reviewed false positives are in `.gitleaksignore` | gitleaks |
| Workflow security: pinned actions, permissions, credentials | zizmor |
| Skill and plugin versions against the changelog | `scripts/check-versions.mjs` |
| Regression tests, when the Makefile, scripts, tests, skills, hooks or plugin manifests change | `scripts/pre-commit-tests.cjs` |

Every hook is pinned to a commit. Hooks never install Node or start Backstage. Installation sets a repository-local hooks path, preserving
existing hooks by delegation/symlinks; global Git settings and the existing
commit-message hook are not modified. At commit time pre-commit checks staged
files and temporarily stashes unstaged tracked changes. Fixers may update
files; review and stage those changes before retrying. The first run downloads
the pinned check environments.

## CI expectations

The `Verify` GitHub Action runs on every push to `main` and on pull requests.
Its jobs run pre-commit checks and `make skill-smoke`, the version check
against the previous commit, a gitleaks scan of the full history, the
TechDocs checker on public repositories, `make skill-llm-verify`, and plugin
manifest validation. Every action is pinned to a commit, and Dependabot
proposes updates a week after each release.
Downloads for the model check are cached, so a run takes a few minutes.

The active `protect-main` ruleset requires pull requests, resolved review
threads, and all eight `Verify` checks from GitHub Actions. The branch must
be up to date before merging. Direct pushes, force pushes, and deletion are
blocked; there are no configured bypass actors. Keep required check names
in the ruleset synchronized with workflow job names.

Mandatory approvals and `CODEOWNERS` review are not required while there is
only one listed owner, because authors cannot approve their own pull
requests. Add an independent eligible reviewer before enabling that gate.
Local hooks provide earlier feedback but can be skipped; required CI gates
merges. See [Make a skill's rules hard](hard-rules.md) for the control
boundaries.

The `Docs` Action runs after merge, builds this MkDocs site and publishes it to
[GitHub Pages](https://gautampachnanda101.github.io/agent-skills/).
It does not run on pull requests and is not a required merge check.

## Releases

Every change to a skill raises that skill's `metadata.version` and updates
`CHANGELOG.md`. `scripts/check-versions.mjs` enforces this before each commit
and in CI. It also checks that each skill's page under `docs/skills/` states
its version, and that the newest released changelog section is the plugin
version. Record changes under `## [Unreleased]` until you release.

To release:

1. Bump `version` in `.claude-plugin/plugin.json` using
   [Semantic Versioning](https://semver.org/). The tag is `v<version>`. Then
   run `node scripts/plugin-manifests.mjs --write`, which copies the version
   into `plugin.json` and `gemini-extension.json`; the tests fail if you
   forget.
2. Rename `## [Unreleased]` to `## [<version>] - <date>`, and add an empty
   `## [Unreleased]` above it.
3. Run `make skill-evals` for each skill you changed, and record the pass
   rate in the changelog entry.
4. Optionally, write fuller notes in `.github/release-notes/v<version>.md`.
   A first line `# <title>` becomes the release title. Without the file,
   the notes are the version's changelog section.
5. Push and wait for a green `Verify` run. It also validates the plugin
   manifests with `claude plugin validate --strict .`.
6. Check the notes, then publish:

   ```sh
   node scripts/release.mjs --dry-run
   node scripts/release.mjs --target "$(git rev-parse HEAD)"
   ```

   It skips a version that is already released, and refuses a tag that
   points at another commit.

### npm distribution

The npm package `@gpachnanda/agent-skills` is publicly available.
It exposes `agent-skills`
and the compatibility alias `agent-skills-local`. npm installs the bundled
skill revision; no installer lifecycle scripts or runtime dependencies are
needed. See [decision 0011](decisions/0011-versioned-npm-distribution.md).

With the npm setup below, a push to `main` authorizes automatic publication
when the stable package version in `package.json` is newer than every stable
version published on npm, even if the previous push used the same version.
The `npm-publish` job in `Verify` waits for all eight checks and checks out
the same commit. It skips an already published version and fails on a
downgrade below the highest published stable version. An unpublished
version can be corrected downward if it is still newer than all published
stable versions. Registry lookup failures block publication. Package versions are
independent of plugin and skill versions. Before publishing an unpublished package
version, a separate read-only job refreshes stale or missing recordings with
Ollama Cloud (`deepseek-v4.1-flash`) using the repository secret `OLLAMA_API_KEY`.
This job runs only for verified `main` releases, never for pull requests.
It consumes Cloud quota and preserves recordings as an artifact, not a Git
commit. The publisher restores that artifact and requires current genuine
behaviour recordings through `scripts/check-release-evidence.mjs`; synthetic
grader fixtures do not qualify. See [Behaviour evals](verification.md#run-the-behaviour-evals)
for the credential boundary and artifact retention.

Before merging a release PR, document the new package version in the
changelog, inspect `npm pack --dry-run`, and run the packed CLI tests and all
repository gates. CI inspects the package with a dry run, then publishes
with provenance using npm trusted publishing. It does not publish on PRs,
create GitHub releases, or store an npm token. Do not reuse published versions:
a rerun after successful publication reports that the version is already
published and skips it. Check npm before retrying an ambiguous publish
failure. See [decision 0012](decisions/0012-automatic-npm-publication.md).

If publication failed before npm accepted the version, use **Run workflow**
for `Verify` on `main`, with `release_base` set to the full commit SHA before
the failed package-version bump. This retries evidence generation and
publication without inventing a new package version:

```sh
gh workflow run verify.yml --ref main -f release_base=FULL_PRE_BUMP_COMMIT_SHA
```

The manual path runs the same checks and cannot publish from a feature
branch. A rerun uses its original workflow definition; to use workflow
changes, merge them before starting a new manual run. Do not retry a version
npm already accepted.

#### One-time trusted-publisher setup

A maintainer with npm package access must configure the trusted publisher
for `@gpachnanda/agent-skills` in npm. The npm account scope differs from the
GitHub repository owner:

| Field | Value |
| --- | --- |
| Provider | GitHub Actions |
| Organization or user | `gautampachnanda101` |
| Repository | `agent-skills` |
| Workflow filename | `verify.yml` |
| Environment | None; this job does not use a GitHub environment |

Version 2.0.0 was published manually and the trusted-publisher configuration
above was registered and read back. Version 2.0.1 was published by the
Verify workflow with signed provenance and appeared in the public registry.
Registry processing can take time after npm accepts a publish; check the
registry before retrying. Do not paste credentials into this repository
or chat. Check npm's current
[trusted-publishing documentation](https://docs.npmjs.com/trusted-publishers/)
for current account and publisher requirements.

The workflow requires npm 11.5.1 or later and GitHub's hosted Ubuntu runner.
Missing trust, authentication errors, network errors, and duplicate versions
fail the job; there is no fallback to a stored token or manual approval.
