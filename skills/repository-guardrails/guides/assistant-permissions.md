# Assistant permission templates

Use this guide after detecting an assistant from repository-local evidence.
The templates live in `templates/` and are conservative starting points. Merge
with existing settings, preserve unrelated entries, and preview the merged
result. A template is not evidence that the installed assistant version
supports it; record that as unverified when the host cannot validate it.

## Common command classes

The templates ask for every edit and for these production write classes:

- infrastructure: `terraform apply/destroy/import/state ...`, the same `tofu`
  subcommands, and `pulumi up/destroy/import/stack ...`;
- clusters: mutating `kubectl` subcommands (`apply`, `create`, `delete`,
  `patch`, `replace`, `edit`, `scale`, `rollout`, `set`, `drain`, `cordon`,
  `taint`, `label`, `annotate`) and mutating/release `helm` commands;
- database migrations: Prisma, Alembic, Django, Rails, Knex, Sequelize,
  Flyway, Liquibase, `goose`, and `migrate`-style commands that change a
  shared database;
- deployment: `azd up/deploy`, Octopus, `serverless deploy`, `vercel`,
  `netlify deploy`, `gh workflow run`, and provider deployment CLIs;
- cloud writes: create, update, delete, deploy, set, tag, and policy/config
  mutations through Azure, AWS, Google Cloud, and comparable CLIs.

Read-only `plan`, `show`, `get`, `describe`, `status`, `diff`, `dry-run`, and
list operations stay available where the host pattern language can distinguish
them. Opaque wrappers, shells, or `eval` must ask rather than be auto-approved.

All review roles deny `git push`, `git merge`, and `gh pr merge`. More than one
assistant permission system has precedence rules: place these denies after or
more specifically than broad shell allows, as its schema requires.

## Template mapping

| Assistant | Source | Target | Enforcement |
| --- | --- | --- | --- |
| Copilot | `templates/copilot/hooks.json` | `.github/hooks/repository-guardrails.json` | `preToolUse` hook asks on writes and denies review merges/pushes |
| Cursor | `templates/cursor/hooks.json` | `.cursor/hooks.json` | `beforeFileEdit` and `beforeShellExecution` hooks |
| Kiro | `templates/kiro/agent.json` | `.kiro/agents/repository-guardrails.json` | capability `permissions.rules` |
| Claude Code | `templates/claude/settings.json` | `.claude/settings.json` | `permissions.ask` and `permissions.deny` |
| Cline | `templates/cline/guardrails.json` | `.cline/guardrails.json` | SDK-style `toolPolicies`; the host must opt into this workspace file |
| OpenCode | `templates/opencode/opencode.json` | `opencode.json` | ordered `permissions` rules |

Copilot and Cursor hook formats run the copied checker. Cline's extension
stores approval state in its host and may not consume workspace JSON directly;
therefore the Cline file is a configuration contract for a Cline SDK or a
repository wrapper, not a claim that the VS Code extension reads it. If the
host cannot load it, do not rename it to a different extension or edit global
settings. Report a manual configuration step instead.

The same boundary applies to all templates: never modify a user profile,
organization policy, repository API setting, or remote ruleset to make a
workspace guardrail appear installed.
