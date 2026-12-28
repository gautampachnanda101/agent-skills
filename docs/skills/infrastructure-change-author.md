# infrastructure-change-author

**Version 1.0.2 · [`SKILL.md`](https://github.com/gautampachnanda101/agent-skills/blob/main/skills/infrastructure-change-author/SKILL.md) · plugin name `agent-skills:infrastructure-change-author`**

Writes an infrastructure-as-code change on a branch: Terraform, OpenTofu,
Kubernetes manifests, Helm values, or Kustomize. It reads the repository's
existing code first and reuses its provider versions, modules, naming, and
tags. It applies safe defaults unless you or a repository rule say
otherwise, checks its work in read-only modes, and hands over a summary for
the pull request. It never applies the change: a person approves it and
the pipeline applies it, as
[decision 0010](../decisions/0010-production-changes-go-through-reviewed-code.md)
sets out.

## Defaults it applies

| Concern | Default |
| --- | --- |
| Access | Private; no public ACL or policy for everyone; ingress only from named ranges |
| Encryption | At rest, with the repository's key if it has one |
| Identity | Named actions on named resources, never `*` |
| Data | Deletion protection, backups or versioning |
| Secrets | A sensitive variable or a secrets-manager reference, never a value |
| Dependencies | Pinned modules, constrained providers, versioned images |
| Workloads | Non-root, no privilege escalation, resource limits |

When a change would replace a resource that holds data, such as turning on
encryption for an existing database, it writes nothing. It says what would
be lost, offers a safe path such as a snapshot and restore, and asks.

## What ships

| File | Purpose |
| --- | --- |
| [`SKILL.md`](https://github.com/gautampachnanda101/agent-skills/blob/main/skills/infrastructure-change-author/SKILL.md) | Read the repository, stop before data loss, write with safe defaults, check read-only, hand over |
| [`references/defaults.md`](https://github.com/gautampachnanda101/agent-skills/blob/main/skills/infrastructure-change-author/references/defaults.md) | Safe settings for buckets, databases, networks, identity, and workloads, and which changes replace a resource |
| [`scripts/check-iac.mjs`](https://github.com/gautampachnanda101/agent-skills/blob/main/skills/infrastructure-change-author/scripts/check-iac.mjs) | The same checker as `infrastructure-change-review`: public access, open ingress, wildcard IAM, deletion, secrets, unpinned modules and images |

## Use it

> Add an S3 bucket for the orders service's application logs in
> infra/logs.tf. Logs are kept for 90 days.

Its reply lists the changed files, what the plan will do, the defaults and
assumptions, a rollback note, the checks that ran, and the next step: a
pull request. To keep applies with a person whatever the model does, add
the `ask` rules in
[Make a skill's rules hard](../hard-rules.md#production-reviewed-code-with-a-person-in-the-loop).

To review the change once written, use
[infrastructure-change-review](infrastructure-change-review.md). For
pipeline files, use [ci-workflow-review](ci-workflow-review.md).

<!-- generated:concrete-examples:start -->

## Concrete example

**Verified by:** [routing prompt fixture](https://github.com/gautampachnanda101/agent-skills/blob/main/tests/routing-prompts.json), the routing regression check, [behavior eval](https://github.com/gautampachnanda101/agent-skills/blob/main/skills/infrastructure-change-author/evals/evals.json), [recorded behavior: pass rate unmeasured; transcript: add-bucket](https://github.com/gautampachnanda101/agent-skills/blob/main/skills/infrastructure-change-author/tests/agent-transcripts/add-bucket.json).

### Prompt

> Add an S3 bucket to our Terraform with safe defaults

### Expected result

A private, encrypted logs bucket named like the exports bucket, with local.tags, all four public-access settings true, the repository's KMS key, a 90-day expiration rule, and no force_destroy; then the hand-over headings.

<!-- generated:concrete-examples:end -->
