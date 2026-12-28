# Installing the skills

The directories under `skills/` are the source — assistants do not
automatically discover them just because the repository is open. The Make and
local npm installers require a checkout; a published npm bundle or the optional
third-party installer removes that requirement. Installation never registers
anything in Backstage.

In this page:

- [Quick start](#quick-start) — install with npm or from a checkout
- [Install with npx](#install-with-npx)
- [Updating installed copies](#updating-installed-copies)
- [Installing as a Claude plugin](#installing-as-a-claude-plugin)
- [Installing as a plugin in other assistants](#installing-as-a-plugin-in-other-assistants)
- [Destinations and overrides](#destinations-and-overrides) — the full path
  table
- [Manual copying](#manual-copying) — including a PowerShell example
- [Assistant-specific notes](#assistant-specific-notes)

## Quick start

Install from the published npm package without a checkout:

```sh
npx @gpachnanda/agent-skills@latest
```

In the wizard, choose a scope, destination, and skills. Review the proposed
changes and confirm them to install.

To install every skill into the default personal destinations from a
checkout, run this command from the repository root:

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
[Agent Skills specification](https://agentskills.io/specification) in the
repository tests. Each assistant documents what it does with them. Discovery differs per
product: some assistants read only project-local paths, and cloud sessions
may ignore personal directories.

## Install with npx

### Versioned npm distribution

The package is published as `@gpachnanda/agent-skills`, with the
`agent-skills` command. An unpublished package version on `main` that is newer
than every published stable version is configured to publish automatically
after all Verify checks pass:

```sh
# Install: npm fetches the published bundle, then the wizard asks where to write.
npx @gpachnanda/agent-skills@latest

# Update: choose a destination and refresh only the bundled skills installed there.
npx @gpachnanda/agent-skills@latest update
```

No clone, Git command, Make, or separate template download is required.
`@latest` means the current npm release, not the repository's main branch.
This site describes the current repository, so it can include skill features
that have not reached the published package yet.
For a reproducible installation, replace `latest` with an exact published
package version. Each package bundles skill versions and templates together;
skill versions may differ from the package version.

The update wizard previews installed and bundled versions before confirmation,
including same-version replacement or a downgrade when using an older package.
It preserves unrelated skill directories and refuses foreign matching skills
and symlinks. Local edits inside a confirmed replacement are overwritten.
It does not remove renamed skills or discover installations at custom destinations
not selected in the wizard.

The `status` command was added in package version 2.2.0; older packages report
`Unknown option: status`. Check the version that `@latest` resolves to:

```sh
npm view @gpachnanda/agent-skills version
```

From a checkout, `make status` is an alternative. It compares the checkout's
skill versions with the personal destinations by default; add
`DEST=/path/to/skills` to inspect one directory. It does not compare against
the npm package.

To list installed skills without changing them, choose a project, personal,
or custom scope in a terminal:

```sh
npx @gpachnanda/agent-skills@latest status
```

The report includes skills from other sources and compares matching skills
owned by this project with the versions bundled in the npm package. It
reports symbolic links without following them. Without `--dest`, `status`
needs a terminal; for a specific directory or automation, pass
`status --dest /path/to/skills`. The command does
not search custom directories unless you select or specify them. Project and
personal scopes search the respective paths in
[Destinations and overrides](#destinations-and-overrides).

Status output uses a heading and clear up-to-date, update-available, and
not-installed states. Colour is enabled only for supported terminals. Set
`NO_COLOR=1` or pass `COLOR=never` to `make status` for plain text; pass
`COLOR=always` to force colours.

npm may download and execute the package before the wizard starts; review npm's
package execution prompt. The installer itself does not access the network.
Use explicit flags for automation:

```sh
npx @gpachnanda/agent-skills@latest update --dest /path/to/project/.agents/skills
```

This explicit command authorizes replacement without an interactive prompt.
It updates only installed matching skills; it fails if none are found.
Use `--skill backstage-catalog-builder` to restrict the update to one skill.

### Offline checkout installation

From a checkout, Node.js 20+ and npm can install the bundled skills and
their templates without Make or network access:

```sh
npx --offline --no-install agent-skills-local
```

With no flags, the installer starts a terminal wizard:

1. Choose the current project or your personal home directory.
2. Choose one directory, a custom directory, or all four listed directories.
3. Choose one skill or all bundled skills.
4. Review the destination and each install or replacement, then confirm.

The wizard writes nothing before confirmation; Enter at the confirmation
cancels. On success it summarizes each destination and installed or updated
skill, including its bundled version and the number of copies. Replacing an
existing matching skill removes local modifications
inside that skill. Foreign skills and symlinks remain protected. Personal
locations are suggestions based on the table below, not proof that your
assistant version supports them. Selecting all four can cause duplicate
discovery in assistants that search multiple locations. Updates affect only
bundled skills already installed in each selected directory; if one destination
fails after others succeed, the wizard reports the completed destinations.

The wizard requires both input and output to be terminals. Piped or CI
invocations with no flags fail with guidance instead of waiting for input.
Terminal help, headings, and option numbers use color where supported; set
`NO_COLOR` or `TERM=dumb` to disable it.
Flags keep the existing non-interactive interface; for example:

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

For example, from the installer checkout, fetch the latest repository
revision and refresh one installed skill:

```sh
git pull --ff-only
npx --offline --no-install agent-skills-local --dest /path/to/project/.agents/skills --skill backstage-catalog-builder --update
```

Use your original installation destination. Alternatively, rerun the
no-flags wizard, select that destination and skill, and confirm the
replacement. Neither route checks for updates automatically or selects a
remote version; the installed content comes from the current checkout.

The `agent-skills-local` command remains an alias for checkout users.
As a separate alternative, the third-party [skills CLI](https://github.com/vercel-labs/skills)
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

## Installing as a plugin in other assistants

Gemini CLI and Codex can install the repository through their own plugin
systems, and OpenCode finds the skills once they are in `.agents/skills`. Two
files at the repository root serve Gemini CLI and clients of the
[Agent Plugins](https://github.com/agentplugins/agent-plugins-spec) standard.
Both are generated from `.claude-plugin/plugin.json`, so the name, version,
and description match everywhere.

| Assistant | Uses | Install | What was tested |
| --- | --- | --- | --- |
| Gemini CLI | `gemini-extension.json` | `gemini extensions install <clone path or repository URL>` | `gemini extensions validate` passed, and an install from a local clone enabled the extension and found 19 of 19 skills. |
| Codex | `.claude-plugin/marketplace.json` | `codex plugin marketplace add <clone path>`, then `codex plugin add agent-skills@gautampachnanda101-agent-skills` | An install from a local clone enabled the plugin and cached 19 skills. It also worked with both root files deleted, so Codex does not need them. |
| OpenCode | none; reads `.agents/skills` | `npx @gpachnanda/agent-skills install --dest ~/.agents/skills` | With the skills in a project's `.agents/skills`, `opencode debug skill` listed 19. |
| Other clients of the Agent Plugins standard | `plugin.json` | See the client's documentation | `plugin.json` passes the standard's official schema. No client was tried. |

These checks ran from a local clone, not from the GitHub URL, and only on one
Mac with the CLI versions current in December 2026. Gemini CLI expects the
extension name to match its folder name. The repository is named
`agent-skills`, the same as the plugin.

Do not edit the two files by hand. After you change
`.claude-plugin/plugin.json`, run `node scripts/plugin-manifests.mjs --write`.
The tests fail when a file differs from what the manifest generates, when a
manifest breaks its format's rules, or when `skills/` breaks the standard's
layout, such as a skill folder with no `SKILL.md` or a link that leaves the
plugin.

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
