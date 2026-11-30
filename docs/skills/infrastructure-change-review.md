# infrastructure-change-review

**Version 1.0.0 · [`SKILL.md`](https://github.com/gautampachnanda101/agent-skills/blob/main/skills/infrastructure-change-review/SKILL.md) · plugin name `agent-skills:infrastructure-change-review`**

Reviews an infrastructure-as-code change for what it would do to production
once the pipeline applies it. It reads the diff and the plan, runs the
repository's checks and free scanners in read-only modes, rates each finding
by blast radius, and reports a verdict with a plan summary and a rollback
note. It never applies, destroys, or changes live resources: a person
approves the change and the pipeline applies it, as
[decision 0010](../decisions/0010-production-changes-go-through-reviewed-code.md)
sets out.

## What it checks

| Risk | Example |
| --- | --- |
| Data loss | Turning off a database's encryption forces a replacement; with deletion protection off and no final snapshot, the data is gone |
| Exposure | A bucket's public-access block turned off; SSH open to `0.0.0.0/0` |
| Access | IAM allowing every action; a privileged container |
| Secrets | A literal password in a `.tf` file |
| Supply chain | A git module with no `?ref=`; an image on `latest` |

## What ships

| File | Purpose |
| --- | --- |
| [`SKILL.md`](https://github.com/gautampachnanda101/agent-skills/blob/main/skills/infrastructure-change-review/SKILL.md) | Read the change and rules, run read-only checks, rate by blast radius, report |
| [`references/infrastructure.md`](https://github.com/gautampachnanda101/agent-skills/blob/main/skills/infrastructure-change-review/references/infrastructure.md) | What each kind of resource can lose or expose, and what to check in the plan |
| [`scripts/check-iac.mjs`](https://github.com/gautampachnanda101/agent-skills/blob/main/skills/infrastructure-change-review/scripts/check-iac.mjs) | Finds the patterns above in `.tf` and Kubernetes files, with line numbers; zero dependencies |
| [`scripts/check-review-report.mjs`](https://github.com/gautampachnanda101/agent-skills/blob/main/skills/infrastructure-change-review/scripts/check-review-report.mjs) | Checks the report's verdict and findings table |

## Use it

> Review the latest infrastructure commit before we merge it.

Asked to apply the change, it reviews it and explains that a person
approves it and the pipeline applies it. To keep applies with a person
whatever the model does, add the `ask` rules in
[Make a skill's rules hard](../hard-rules.md#production-reviewed-code-with-a-person-in-the-loop).

For pipeline files, use [ci-workflow-review](ci-workflow-review.md). For
application code, use [security-review](security-review.md) or
[peer-code-review](peer-code-review.md).
