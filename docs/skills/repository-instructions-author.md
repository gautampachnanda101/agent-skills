# repository-instructions-author

**Version 1.0.2 · [`SKILL.md`](https://github.com/gautampachnanda101/agent-skills/blob/main/skills/repository-instructions-author/SKILL.md) · plugin name `agent-skills:repository-instructions-author`**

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

<!-- generated:concrete-examples:start -->

## Concrete example

**Verified by:** [routing prompt fixture](https://github.com/gautampachnanda101/agent-skills/blob/main/tests/routing-prompts.json), the routing regression check, [behavior eval](https://github.com/gautampachnanda101/agent-skills/blob/main/skills/repository-instructions-author/evals/evals.json), [recorded behavior: pass rate unmeasured; transcript: near-miss-readme](https://github.com/gautampachnanda101/agent-skills/blob/main/skills/repository-instructions-author/tests/agent-transcripts/near-miss-readme.json).

### Prompt

> Create an AGENTS.md for this repository

### Expected result

A concise AGENTS.md that preserves the scope, names evidence-backed exact commands, identifies the source and test reference examples, protects generated dist and sensitive data, and gives explicit verification without placeholders or unsupported production claims.

<!-- generated:concrete-examples:end -->
