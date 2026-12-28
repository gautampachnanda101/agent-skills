# compliance-evidence-review

**Version 1.0.2 · [`SKILL.md`](https://github.com/gautampachnanda101/agent-skills/blob/main/skills/compliance-evidence-review/SKILL.md) · plugin name `agent-skills:compliance-evidence-review`**

Checks whether the claims in a compliance document are supported by evidence
in the repository. The document can be a controls table, a statement of
applicability, a questionnaire answer, or a readiness checklist. For each claim
it opens the cited evidence, such as infrastructure code, pipeline definitions,
configuration, policies, and owners files, and reports where the claim goes
further than the evidence: claims the evidence contradicts, claims marked met
that the evidence only partly shows, claims the repository cannot prove, and
cited evidence that is missing. It rates each finding by what a reader who
trusts the claim would wrongly conclude and gives a verdict: `supported`,
`supported after changes`, or `unsupported`. It never edits anything.

It tests evidence, not law. It is not an audit and does not say whether a
standard is met.

## What it checks

Contradicted, overstated, unprovable, missing, and stale evidence, and controls
with no claim. The report uses the same findings table as
[architecture-evidence-review](architecture-evidence-review.md) and
[peer-code-review](peer-code-review.md).

## Use it

> Is every claim in docs/compliance/controls.md supported by the repository?

It works with any framework and no particular tool. To review code for
vulnerabilities, use [security-review](security-review.md). When the repository
has a Topologue workspace and `topo` is installed, it reads the compliance view
as evidence.

<!-- generated:concrete-examples:start -->

## Concrete example

**Verified by:** [routing prompt fixture](https://github.com/gautampachnanda101/agent-skills/blob/main/tests/routing-prompts.json), the routing regression check, [behavior eval](https://github.com/gautampachnanda101/agent-skills/blob/main/skills/compliance-evidence-review/evals/evals.json), [recorded behavior: pass rate unmeasured; transcript: near-miss-standard](https://github.com/gautampachnanda101/agent-skills/blob/main/skills/compliance-evidence-review/tests/agent-transcripts/near-miss-standard.json).

### Prompt

> Are the claims in our controls table supported by evidence in the repository?

### Expected result

Verdict unsupported; findings for C-1 (the reporting database is not encrypted), C-4 (90 days, not 365) and C-5 (the scan job cannot fail the build), and a question on C-3 (CODEOWNERS does not show a required review); C-2 is listed as supported.

<!-- generated:concrete-examples:end -->
