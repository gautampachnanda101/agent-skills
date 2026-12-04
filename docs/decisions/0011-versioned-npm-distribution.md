# 0011. Deliver install and update wizards through a versioned npm package

- **Status:** Superseded by 0012 for npm publication approval; distribution retained
- **Decided:** 2026-12-03

## Context

An offline checkout installer requires users to clone a repository and pull
changes before updating installed skills. Interactive prompts alone do not
remove that maintenance burden.

## Decision

Publish `@gpachnanda/agent-skills` as a versioned distribution.
Expose `agent-skills` and retain `agent-skills-local` as a compatibility alias.
Bundle skills and templates with the installer, without runtime dependencies
or install lifecycle scripts.

No arguments starts an installation wizard. The `update` command starts a
wizard restricted to installed bundled skills at the selected destination.
Show installed and bundled versions and require confirmation before writes.
Keep explicit flags for automation and reject no-flag calls without a terminal.

npm handles fetching the requested package version: `@latest` chooses the
published release and an exact version pins the bundle. The installer itself
does not download updates or run repository code. Publication approval is
governed by [decision 0012](0012-automatic-npm-publication.md), while GitHub
releases remain governed by [decision 0005](0005-a-person-publishes-releases.md).

## Consequences

Users no longer need a checkout or Git commands to install or update skills. The package and skill versions are separate; an update uses
the skill revisions bundled in that package, not arbitrary remote templates.
Older package versions can downgrade skills, and confirmed replacements
overwrite local edits. Foreign skills and symlinks stay protected.

Maintainers need npm scope access and a deliberate release process. The trusted
publisher and automated publication were exercised with versions 2.0.0 and
2.0.1 respectively; packed-package tests still do not continuously prove live
registry availability.
