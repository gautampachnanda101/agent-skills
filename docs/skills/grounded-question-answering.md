# grounded-question-answering

**Version 1.0.0 · [`SKILL.md`](https://github.com/gautampachnanda101/agent-skills/blob/main/skills/grounded-question-answering/SKILL.md) · plugin name `agent-skills:grounded-question-answering`**

Answers factual questions only from retrieved evidence. Every material claim
is cited; supplied files and implementation evidence are the source of truth;
established standards, RFCs, specifications, and official API documentation
are first-class evidence that must be checked against the actual implementation.
The skill reports conflicts and missing evidence instead of guessing.

## Inputs

- URLs and local Markdown or text
- Word, Excel/CSV, PDF, and images (with approved extractors or OCR when needed)
- local repositories and named open-source repositories or refs
- a repository `vetted-sources.yaml` that approves exact standards, official
  documentation, repositories, domains, and access rules

The skill declares optional extractor and network requirements. It never
assumes that a PDF, Office file, image, private URL, or repository is readable.
It asks before an unrequested network request or importer and never uses
podcasts or blogs to support an otherwise unconfirmed factual claim.

## Use it

> Using the supplied implementation, API reference, RFC, and test results,
> explain whether the token endpoint follows the standard. Cite every claim
> and identify conflicts.
>
> Answer the question from these files and this vetted source configuration.
> If a source is unavailable, say what remains unverified.

## Checks it bundles

| Checker | Fails when |
| --- | --- |
| `check-grounded-answer.mjs` | A factual bullet lacks a source, a citation has no Sources entry, a source has no locator, or a blog/podcast silently supports a fact |
| `check-vetted-sources.mjs` | A configuration lacks source IDs, targets, trust or access rules, pins an unbounded wildcard, or permits a blog/podcast as factual evidence |

The source policy and configuration are in
[source-policy.md](https://github.com/gautampachnanda101/agent-skills/blob/main/skills/grounded-question-answering/source-policy.md)
and [vetted-sources.example.yaml](https://github.com/gautampachnanda101/agent-skills/blob/main/skills/grounded-question-answering/vetted-sources.example.yaml).
