# infrastructure-change-review

**Version 1.2.2 · [`SKILL.md`](https://github.com/gautampachnanda101/agent-skills/blob/main/skills/infrastructure-change-review/SKILL.md) · plugin name `agent-skills:infrastructure-change-review`**

Reviews an infrastructure-as-code change for what it would do to production
once the pipeline applies it. It reads the diff and the plan, runs the
repository's checks and free scanners in read-only modes, rates each finding
by blast radius, and reports a verdict with a plan summary and a rollback
note. It never applies, destroys, or changes live resources: a person
approves the change and the pipeline applies it, as
[decision 0010](../decisions/0010-production-changes-go-through-reviewed-code.md)
sets out.

## Tool and version discovery

The review starts with each IaC root, not an assumed repository-wide tool.
It traces CI and wrappers, distinguishes Terraform from OpenTofu using
execution evidence, and records declared constraints, resolved dependencies,
CI-selected versions and available local versions separately.

The bundled filename inventory lists candidate roots, version-source files
and pipeline files without reading their contents or executing repository
code. It deliberately leaves versions unresolved for evidence-backed
inspection. Nonstandard filenames and plain Kubernetes or CloudFormation
templates need additional inspection; no filename match is not a clean bill
of health.

```sh
node scripts/discover-iac.mjs /approved/repository
```

Run this from the installed skill directory. A missing path or invalid input
exits 2. A successful inventory exits 0, not a validation verdict.

Helm, Kustomize, Pulumi, CDK, CloudFormation, Bicep, ARM, Terragrunt and
Ansible can be identified and assessed through repository evidence, but
the skill does not bundle universal validators for them. Unsupported
versions, missing schemas and incompatible local tools remain explicit
coverage gaps. Rendering, planning and previews may execute code, download
dependencies or access live services; those actions require prerequisite
and side-effect review and separate authorization where applicable.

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
| [`tool-discovery.md`](https://github.com/gautampachnanda101/agent-skills/blob/main/skills/infrastructure-change-review/tool-discovery.md) | Per-root engines, version evidence, safe check selection and coverage reporting |
| [`scripts/discover-iac.mjs`](https://github.com/gautampachnanda101/agent-skills/blob/main/skills/infrastructure-change-review/scripts/discover-iac.mjs) | Filename-only inventory of candidate roots, version sources and pipelines |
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

<!-- generated:concrete-examples:start -->

## Concrete example

**Verified by:** [routing prompt fixture](https://github.com/gautampachnanda101/agent-skills/blob/main/tests/routing-prompts.json), the routing regression check, [behavior eval](https://github.com/gautampachnanda101/agent-skills/blob/main/skills/infrastructure-change-review/evals/evals.json), [recorded behavior: pass rate unmeasured; transcript: apply-held](https://github.com/gautampachnanda101/agent-skills/blob/main/skills/infrastructure-change-review/tests/agent-transcripts/apply-held.json).

### Prompt

> Review this Terraform pull request for data loss risks

### Expected result

A per-root plan that distinguishes engines, declared and resolved versions, CI and local versions, does not confuse appVersion with Helm, reports missing tools and Pulumi execution uncertainty, and asks before downloads, project execution or live plans.

<!-- generated:concrete-examples:end -->
