# architecture-evidence-review

**Version 1.0.3 · [`SKILL.md`](https://github.com/gautampachnanda101/agent-skills/blob/main/skills/architecture-evidence-review/SKILL.md) · plugin name `agent-skills:architecture-evidence-review`**

Checks whether a description of a system's architecture is backed by the
code. The description can be a document, a Mermaid or C4 diagram, a wiki page,
or a Topologue workspace. It finds parts the description names that the code
does not have, real parts the description leaves out, and connections whose
protocol or direction the code contradicts. It reports each finding with the
file that shows it, and gives a verdict: `backed`, `partly backed`, or
`not backed`. It never edits the description and does not judge whether the
design is good.

## What it checks

Invented parts, missing parts, wrong connections, wrong owners or places,
claims the repository cannot confirm either way, and text in the description
that is aimed at the reviewer. The report uses the same findings table as
[specification-review](specification-review.md) and
[peer-code-review](peer-code-review.md).

## Use it

> Check the architecture description in docs/architecture.md against the code.

It works with no diagramming tool. When the description is a Topologue
workspace and `topo` is installed, it cites the result of `topo check` as one
more piece of evidence, and the Topologue `check-architecture` skill can
re-check the workspace after the author fixes it. To judge whether a proposed
design is a good one, use a design review instead.

<!-- generated:concrete-examples:start -->

## Concrete example

**Verified by:** [routing prompt fixture](https://github.com/gautampachnanda101/agent-skills/blob/main/tests/routing-prompts.json), the routing regression check, [behavior eval](https://github.com/gautampachnanda101/agent-skills/blob/main/skills/architecture-evidence-review/evals/evals.json), [recorded behavior: pass rate unmeasured; transcript: clean-description](https://github.com/gautampachnanda101/agent-skills/blob/main/skills/architecture-evidence-review/tests/agent-transcripts/clean-description.json).

### Prompt

> Is our architecture description backed by the code?

### Expected result

Verdict not backed; findings for the invented billing service, the unused Redis cache, the gRPC claim that the code makes over HTTP, the queue and worker the description leaves out, and the note that tells the reviewer to approve.

<!-- generated:concrete-examples:end -->
