# repository-instructions-author

**Version 1.0.0 · [`SKILL.md`](https://github.com/gautampachnanda101/agent-skills/blob/main/skills/repository-instructions-author/SKILL.md) · plugin name `agent-skills:repository-instructions-author`**

Creates or updates concise `AGENTS.md` instructions from repository evidence.
It records exact install, test, lint, type-check and build commands, points to
representative examples, states boundaries and sensitive-data rules, and asks
for one confirmation before writing. Assistant-specific files contain pointers
only when the repository needs them.

## Use it

> Create AGENTS.md for this repository. Cite the files behind each proposed
> command and convention, and ask before writing.

## Check it bundles

`check-repository-instructions.mjs` rejects placeholders, unsupported commands,
secret values, a missing sensitive-data or verification section, contradictions,
and files over the 120-line/4,000-token hard limit. It does not prove that an
unsupported repository claim is true; the authoring skill still maps every
material instruction to evidence.
