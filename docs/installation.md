# Installing the skills

The directories under `skills/` are the source — assistants do not
automatically discover them just because the repository is open. The Make and
local npm installers require a checkout; the optional third-party installer can
fetch a repository. Installation never registers anything in Backstage.

In this page:

- [Quick start](#quick-start) — the one command for every supported assistant
- [Install with npx](#install-with-npx)
- [Updating installed copies](#updating-installed-copies)
- [Installing as a Claude plugin](#installing-as-a-claude-plugin)
- [Destinations and overrides](#destinations-and-overrides) — the full path
  table
- [Manual copying](#manual-copying) — including a PowerShell example
- [Assistant-specific notes](#assistant-specific-notes)

## Quick start

```sh
make install
```

One run copies every skill directory into four destinations:

| Destination | Used by |
| --- | --- |
| `~/.agents/skills/` | GitHub Copilot in VS Code and CLI, OpenCode, Codex, Gemini CLI, Cursor, Windsurf |
| `~/.kiro/skills/` | Kiro |
| `~/.claude/skills/` | Claude Code |
| `~/.cline/skills/` | Cline |

It writes nothing project-local and needs no administrator permissions.

Copies match the source and are validated against the
[Agent Skills specification](https://agentskills.io/specification.md) in the
repository tests. Each assistant documents what it does with them. Discovery differs per
product: some assistants read only project-local paths, and cloud sessions
may ignore personal directories.

## Install with npx

From a checkout, Node.js 20+ and npm can install the bundled skills and
their templates without Make or network access:

```sh
npx --offline --no-install agent-skills-local --dest .agents/skills --skill backstage-catalog-builder
```

Omit `--skill backstage-catalog-builder` to install all skills. Choose a
destination from the table below; the example is project-local for assistants
that read `.agents/skills/`. Existing skills are protected. To replace a
matching skill owned by this project, explicitly add `--update`; modified
files in that installed skill are replaced. Links and skills owned by others
are not replaced. This command installs the checkout's revision, not the
latest remote version: update the checkout separately before using `--update`.
It does not remove renamed skills; use `make update` for that behavior.

The local package is private and is not published to npm. As a separate
alternative, the third-party [skills CLI](https://github.com/vercel-labs/skills)
can download and install directly from GitHub after you approve its network
access and package execution:

```sh
npx skills add gautampachnanda101/agent-skills --skill backstage-catalog-builder
```

Its prompts, agent destinations, update behavior and installed version are
controlled by that CLI, not this repository. Do not run both installation
methods into the same location without checking for duplicates.

## Updating installed copies

Existing copies are protected: `make install` fails without copying anything
if a skill already exists at a destination. Replace them deliberately after
pulling changes:

```sh
make update
```

`make update` is equivalent to `make install FORCE=1`. Copies never update
automatically, so re-run it whenever the source changes.

When a skill is renamed, `make update` also removes the copy under its old
name. It removes only a folder whose `SKILL.md` has the old name and this
repository's author, so your own skill or a link with that name is kept.
`make status` lists any old copies first. So far, one skill has been
renamed: `doc-author` became `documentation-author` in 2.0.0.

## Installing as a Claude plugin

Claude Code can also install the repository as a marketplace, which keeps
updates flowing through the plugin system:

```sh
claude plugin marketplace add gautampachnanda101/agent-skills
claude plugin install agent-skills@gautampachnanda101-agent-skills
```

Receive published updates with
`claude plugin update agent-skills@gautampachnanda101-agent-skills`. The
marketplace and plugin manifests live in `.claude-plugin/` at the repository
root and are validated in CI. If you also copy into `~/.claude/skills/` with
`make install`, keep only one route — Claude may report a duplicate.

## Destinations and overrides

The paths below are a reference for manual installation; personal paths apply
across projects.

| Assistant | Project skills directory | Personal skills directory |
| --- | --- | --- |
| GitHub Copilot in VS Code (local agent) | `.agents/skills/` or `.github/skills/` | `~/.agents/skills/` or `~/.copilot/skills/` |
| GitHub Copilot CLI | `.agents/skills/` or `.github/skills/` | `~/.agents/skills/` or `~/.copilot/skills/` |
| Kiro | `.kiro/skills/` | `~/.kiro/skills/` |
| OpenCode | `.agents/skills/` or `.opencode/skills/` | `~/.agents/skills/` or `~/.config/opencode/skills/` |
| Claude Code | `.claude/skills/` | `~/.claude/skills/` |
| OpenAI Codex | `.agents/skills/` | `~/.agents/skills/` |
| Gemini CLI | `.agents/skills/` or `.gemini/skills/` | `~/.agents/skills/` or `~/.gemini/skills/` |
| Cursor | `.agents/skills/` or `.cursor/skills/` | `~/.agents/skills/` or `~/.cursor/skills/` |
| Windsurf | `.agents/skills/` or `.windsurf/skills/` | `~/.agents/skills/` or `~/.codeium/windsurf/skills/` |
| Cline | `.cline/skills/` | `~/.cline/skills/` |

Two variables override the automatic destinations:

```sh
# Replace the global destination list
make install GLOBAL_DESTS="$HOME/.agents/skills:$HOME/.kiro/skills"

# Install into a single directory
make install DEST="$HOME/.kiro/skills"
make install DEST="/path/to/project/.claude/skills"
```

For example, installing `backstage-catalog-builder` for the current project in
VS Code's local agent and OpenCode produces
`.agents/skills/backstage-catalog-builder/SKILL.md`. To use it in Kiro too,
copy it separately to `.kiro/skills/backstage-catalog-builder/`.

Avoid two copies of a skill in places one assistant searches. OpenCode, for
example, reads both `~/.agents/skills/` and `~/.claude/skills/`. If an
assistant reports a duplicate, remove one copy.

## Manual copying

Copy the **entire skill directory** by hand, substituting the destination from
the table above. PowerShell example from the repository root:

```powershell
$destination = Join-Path $HOME ".agents/skills"
New-Item -ItemType Directory -Force -Path $destination | Out-Null
$skill = Join-Path $destination "backstage-catalog-builder"
if (Test-Path $skill) {
    Write-Output "Skill already exists; review it before replacing it."
} else {
    Copy-Item -Recurse skills/backstage-catalog-builder $skill
}
```

## Assistant-specific notes

- **Kiro**: the default agent discovers workspace and global skills; custom
  agents need the skill in their `resources` configuration. Kiro can import a
  skill from a public repository URL pointing at the skill directory or its
  `SKILL.md`. See the
  [Kiro documentation](https://kiro.dev/docs/skills/) — global availability
  differs in cloud environments.
- **Cursor**: local and cloud agents handle personal skills differently; see
  the [Cursor documentation](https://cursor.com/docs/skills) before relying on
  a personal installation in the cloud.
- `make help` lists every Make target and option, including the color
  settings (`COLOR=always|never`, `NO_COLOR=1`).
