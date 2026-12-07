# repository-guardrails

**Version 1.0.0 · [`SKILL.md`](https://github.com/gautampachnanda101/agent-skills/blob/main/skills/repository-guardrails/SKILL.md) · plugin name `agent-skills:repository-guardrails`**

Installs reviewable repository-local guardrails after a complete preview and
one confirmation. It merges assistant permissions for GitHub Copilot, Cursor,
Kiro, Claude Code, Cline, and OpenCode: edits ask, production writes ask,
review roles cannot push or merge, and remote settings remain manual-only.
It can also install merge-ready project templates for a PR evidence checklist,
CI, pre-commit checks, and an AI-use policy.

## Use it

> Harden this repository for AI-assisted development. Preview every file,
> detect only the assistants this repository uses, and ask before writing.

## Checks it bundles

`check-guardrails.mjs` validates the manifest, supported assistant targets,
confirmation, production-command families, review denials, and local-only
scope. The generated project templates contain placeholders for pins and must
be filled from repository evidence before they are saved.
