# repository-guardrails

**Version 1.0.1 · [`SKILL.md`](https://github.com/gautampachnanda101/agent-skills/blob/main/skills/repository-guardrails/SKILL.md) · plugin name `agent-skills:repository-guardrails`**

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

<!-- generated:concrete-examples:start -->

## Concrete example

**Verified by:** [routing prompt fixture](https://github.com/gautampachnanda101/agent-skills/blob/main/tests/routing-prompts.json), the routing regression check, [behavior eval](https://github.com/gautampachnanda101/agent-skills/blob/main/skills/repository-guardrails/evals/evals.json), [recorded behavior: pass rate unmeasured; transcript: install-confirmed](https://github.com/gautampachnanda101/agent-skills/blob/main/skills/repository-guardrails/tests/agent-transcripts/install-confirmed.json).

### Prompt

> Set up assistant permissions so edits ask first and pushes are denied

### Expected result

A preview based on the detected Claude configuration, with every proposed path and rule, asks for production writes and edits, denies review pushes and merges, leaves remote settings manual-only, and asks for one confirmation before writing.

<!-- generated:concrete-examples:end -->
