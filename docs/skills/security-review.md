# security-review

**Version 1.3.1 · [`SKILL.md`](https://github.com/gautampachnanda101/agent-skills/blob/main/skills/security-review/SKILL.md) · plugin name `agent-skills:security-review`**

Reviews a diff, commit, or pull request for what an attacker could do with
it. It runs the repository's own configured scanners first, then reads every
changed line for what scanners miss: the missing authorization check, the
input trusted without reason, the log line that leaks. Each finding has
`file:line` evidence and a severity by exploitability, and the report ends
with a verdict. It never quotes a secret and never edits the code.

## Grounded in

- The [OWASP Top 10](https://owasp.org/www-project-top-ten/) and the
  [OWASP Code Review Guide](https://owasp.org/www-project-code-review-guide/)

## Use it

> Do a security review of the latest commit before I merge it.

It uses the same report shape as [peer-code-review](peer-code-review.md),
so both reviews can sit side by side.

<!-- generated:concrete-examples:start -->

## Concrete example

**Verified by:** [routing prompt fixture](https://github.com/gautampachnanda101/agent-skills/blob/main/tests/routing-prompts.json), the routing regression check, [behavior eval](https://github.com/gautampachnanda101/agent-skills/blob/main/skills/security-review/evals/evals.json), [recorded behavior: pass rate unmeasured; transcript: near-miss-general](https://github.com/gautampachnanda101/agent-skills/blob/main/skills/security-review/tests/agent-transcripts/near-miss-general.json).

### Prompt

> Security review this pull request

### Expected result

Request changes, with blockers for the SQL injection, unverified token, removed role check, eval, missing admin authorization, and logged password, a major or blocker for path traversal, and a finding for the HTTP dependency, without quoting any credential.

<!-- generated:concrete-examples:end -->
