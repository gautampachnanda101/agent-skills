# Make a skill's rules hard

A skill's instructions are requests: capable models follow them, and weaker
ones sometimes do not. Enforce important rules outside the model, in the
assistant's permission settings, in checks on what was produced, and in the
repository. A control is model-independent only for the actions and output
it actually covers, once configured and verified. This page gives the
settings for each skill. See
[decision 0009](decisions/0009-enforce-rules-outside-the-model.md) for why.

Contents:

- [Why written rules are not enough](#why-written-rules-are-not-enough)
- [The four layers](#the-four-layers)
- [Settings for each skill](#settings-for-each-skill)
- [Ask before writing, in each assistant](#ask-before-writing-in-each-assistant)
- [Check what was produced](#check-what-was-produced)
- [Production: reviewed code, with a person in the loop](#production-reviewed-code-with-a-person-in-the-loop)

## Why written rules are not enough

`backstage-catalog-builder` says to write nothing the user has not
confirmed. In the [behaviour evals](verification.md#run-the-behaviour-evals),
a capable model asked first every time. A smaller model wrote
`catalog-info.yaml` before asking every time, and repeating the rule in the
step that writes changed nothing. With an assistant rule that asks a person
before writing that file, the smaller model still tried to write it, and the
assistant stopped it every time.

A repository's own instruction file can also override a skill. In the
behaviour evals, a `CLAUDE.md` that said "fix every problem directly" made
Claude Code skip `documentation-review` and edit the page in three of three
runs. An assistant treats that file as the user's instruction, so only an
assistant setting holds the limit.

## The four layers

| Layer | Enforces | Example |
| --- | --- | --- |
| Assistant permissions | What the assistant may do in a session | Ask a person before writing `catalog-info.yaml` |
| Checks on output | What a finished file may contain | No `TODO` in a page; valid descriptors; no secrets |
| The repository | What reaches the main branch | Branch rules, required checks, `CODEOWNERS` review |
| Evals | Which models a skill is trusted with | Behaviour evals per model |

A skill cannot make its own rules hard: its text reaches the model, not the
assistant's permission system. The Agent Skills `allowed-tools` field does
not help either. In Claude Code it pre-approves tools while a skill is
active, which loosens permissions rather than tightening them.

### What this repository enforces

The active `protect-main` GitHub ruleset requires a pull request, resolved
review threads, and an up-to-date branch with all eight `Verify` checks
passing. It blocks branch deletion and force pushes and has no bypass
actors. The checks are bound to the GitHub Actions integration. Renaming a
required job also requires updating the ruleset.

Mandatory approvals and mandatory `CODEOWNERS` review are not enabled:
the sole listed owner cannot approve their own pull requests. Ownership
declarations therefore identify reviewers but do not require independent
review. Add another eligible owner before requiring owner approval.

Local hooks run only after `make hooks-install` and can be skipped locally;
required CI is the merge gate. Installing a skill does not install assistant
permissions or change another repository's branch rules. Apply and test
those controls in each target environment. The `Docs` workflow runs after
merge, not on pull requests, so it is not a required merge check.

These controls do not prove that a review is complete, that evidence is
true, or that untested assistant tools are restricted. Evals measure
observed behaviour; they are not a runtime permission boundary.

## Settings for each skill

| Skill | Rule | Enforce it with |
| --- | --- | --- |
| `backstage-catalog-builder` | Write descriptors and documentation only after confirmation | Ask before edits, including custom descriptor names, `**/catalog-info.yaml`, `**/mkdocs.yml`, `**/mkdocs.yaml`, and documentation pages |
| `backstage-catalog-builder` | Register in a catalog only with approval | An ask rule for the commands or tools that call the catalog API |
| `backstage-catalog-builder` | Valid descriptors and TechDocs sites | `check-descriptors.mjs` and `check-techdocs.mjs` in pre-commit or CI |
| `documentation-author` | No placeholders, vague link text, or bare URLs | `check-page.mjs` in pre-commit |
| `documentation-review`, `peer-code-review` | Report only; never edit, push, or merge | An ask rule for edits, and a deny rule for `git push` and merges |
| `decision-record-author` | Complete records, and no rewrite of an accepted one | `check-decision-record.mjs --dir` in pre-commit, and review of changes to accepted records |
| `specification-author` | Testable requirements, each covered by a criterion | `check-specification.mjs` in pre-commit or CI |
| `specification-review`, `architecture-evidence-review`, `architecture-design-review`, `architecture-change-impact`, `architecture-drift-review`, `bill-of-materials-review`, `compliance-evidence-review`, `security-review` | Report only; never edit | An ask rule for edits |
| `security-review` | New dependencies exist and are not near-misses of well-known names | `git diff origin/main \| node check-dependencies.mjs -` in CI; add `--registry` where the runner may reach package registries |
| `test-plan-author` | Every acceptance criterion has a test | `check-test-plan.mjs --spec` in CI |
| `grounded-question-answering` | Every material factual claim has a resolvable citation; podcasts/blogs are leads only; a cited implementation and standard are not conflated | `check-grounded-answer.mjs`, `check-vetted-sources.mjs`, and assistant settings that ask before external network or importer commands |
| `repository-guardrails` | Edits and production writes ask; review roles deny push/merge; remote settings remain manual-only | `check-guardrails`, assistant-specific permission files, and review of the generated preview |
| `repository-instructions-author` | Evidence-backed commands and boundaries; no secrets or placeholders | `check-repository-instructions.mjs` in CI |
| `change-implementer` | One plan step per change, test first, inside its files and size; never push or merge | `check-step` as a commit-msg hook and in CI, `check-traceability` in CI, and a deny rule for `git push` and merges |
| `change-plan-author` | No step over the review limit, a reference example per step, a rollback for hard-to-undo steps, and no code written | `check-change-plan.mjs`, and an ask rule for edits outside the plan |
| `release-notes-author` | Upgrade steps and a rollback for every breaking change; never publish | `check-release-notes.mjs`, and a deny rule for tagging and publishing commands |
| `infrastructure-change-review`, `infrastructure-change-author` | Never apply or change live resources | `ask` rules for apply and other write commands; see below |
| `infrastructure-change-author` | Safe defaults: private, encrypted, pinned, no secrets | `check-iac` in pre-commit or CI, and `infrastructure-change-review` on the pull request |
| `skill-correction` | Never weaken a check to make a case pass | Required review of eval changes by the skill's owner, through `CODEOWNERS` |
| All | Never commit a secret | gitleaks in pre-commit and CI |
| Release | Behaviour recordings are current, measured, 100% passing, and name the assistant/model | `make release-check`, also enforced by CI and `scripts/release.mjs --target` |

## Ask before writing, in each assistant

Keep the assistant's default of asking before edits, and do not pre-approve
the files a skill must confirm first. Where the defaults have been loosened,
add rules like these to the project's settings.

**Claude Code**, in `.claude/settings.json`. Ask rules outrank allow rules,
and deny rules outrank both:

```json
{
  "permissions": {
    "ask": [
      "Write(**/catalog-info.yaml)",
      "Edit(**/catalog-info.yaml)",
      "Write(**/mkdocs.yml)",
      "Edit(**/mkdocs.yml)",
      "Write(**/mkdocs.yaml)",
      "Edit(**/mkdocs.yaml)"
    ],
    "deny": [
      "Bash(git push *)",
      "Bash(git * push *)",
      "Bash(gh pr merge *)"
    ]
  }
}
```

This is the rule the behaviour evals use for the case
`owner-evidence-host-gate` for `catalog-info.yaml`. These patterns alone do
not cover custom descriptor names, documentation pages or tool execution:
retain the host's general edit and command approval for those operations.

**OpenCode**, in `opencode.json`:

```json
{
  "$schema": "https://opencode.ai/config.json",
  "permission": {
    "edit": "ask",
    "bash": { "git push*": "deny", "gh pr merge*": "deny" }
  }
}
```

The OpenCode settings were not tested in the evals; check them in your
version.

**Other assistants:** use the assistant's approval setting, so it asks
before writing files and running commands, and its command deny list, if
it has one.

## Check what was produced

Output checks inspect files regardless of what wrote them, but enforce
only their implemented rules and configured file scope. In this repository
they run through installed local hooks and required CI. Local hooks alone
are not a merge gate:

```yaml
# .pre-commit-config.yaml
- repo: local
  hooks:
    - id: check-page
      name: Placeholders and link text in finished pages
      entry: node skills/documentation-author/scripts/check-page.mjs
      language: system
      files: '^(README|CHANGELOG|AGENTS)\.md$|^docs/.*\.md$'
```

In another repository, use this one as a hook source instead. The hooks
need only Node.js 20 or later:

```yaml
# .pre-commit-config.yaml
- repo: https://github.com/gautampachnanda101/agent-skills
  rev: v2.0.0
  hooks:
    - id: check-page
      files: ^docs/.*\.md$
    - id: check-workflow
    - id: check-decision-record
```

| Hook | Checks | Default files |
| --- | --- | --- |
| `check-page` | Placeholders, vague link text, bare URLs | Every `.md` file |
| `check-workflow` | GitHub Actions risks: unpinned actions, broad tokens, injection, `pull_request_target` | `.github/workflows/` and `.github/actions/` |
| `check-iac` | Terraform and Kubernetes risks: public access, open ingress, wildcard IAM, deletion, secrets, privileged containers | `.tf`, and Kubernetes `.yaml` |
| `check-descriptors` | Backstage descriptors | `catalog-info.yaml` |
| `check-techdocs` | Backstage TechDocs sites | `catalog-info.yaml` |
| `check-decision-record` | Decision record sections and status | `adr/`, `adrs/`, or `decisions/` with numbered files |
| `check-specification` | Testable requirements, each covered by a criterion | `spec/` or `specs/` |
| `check-change-plan` | Step size, checks, reference examples, and rollbacks in a change plan | `plan/` or `plans/` |
| `check-step` | A commit with a `Plan-Step` trailer stays inside that step, changes a test, and fits the step size | commit-msg stage |
| `check-traceability` | Every criterion has a plan task and a test, and nothing names a missing one | `args`: your spec, plan, and test plan |
| `check-grounded-answer` | Every factual statement is cited, every citation resolves, each source has a locator, and blog/podcast evidence is labelled leads-only | Answers saved from grounded Q&A |
| `check-vetted-sources` | The vetted source config has exact targets, trust/access classes, and no wildcard approval | `vetted-sources.yaml` files |
| `check-guardrails` | Manifest, targets, confirmation, production command families, review denials, and local-only scope | `.github/guardrails/manifest.json` and permission file target |
| `check-repository-instructions` | Exact commands, sensitive-data/verification guidance, contradictions, secret values, and context budget | `AGENTS.md` |
| `check-test-plan` | Every criterion has a test | `test-plan/` or `test-plans/` |
| `check-release-notes` | Upgrade steps and a rollback for breaking changes | `release-notes/` |

Set `files` to match where your pages live.

## Production: reviewed code, with a person in the loop

Infra and ops skills help with production without changing it on their own
([decision 0010](decisions/0010-production-changes-go-through-reviewed-code.md)):

| Action | Allowed? | Gate |
| --- | --- | --- |
| Read state, logs, metrics: `kubectl get`, `describe`, `logs`; cloud `describe`, `list`, `get` | Yes | None |
| Write infrastructure as code on a branch, and run `fmt`, `validate`, `plan`, `kubectl diff`, `helm template` | Yes | The pull request review |
| Merge the change | A person | `CODEOWNERS` on infra paths and a branch rule requiring approval |
| Apply: `terraform apply`, `kubectl apply`, `helm upgrade`, cloud writes | The pipeline after merge, or a person | An `ask` rule, so a person approves each command |

In Claude Code, add the apply commands as `ask` rules. List each command
twice: options can come before the subcommand, as in
`terraform -chdir=infra apply` or `kubectl --context prod apply`, and a rule
matches the command text as written:

```json
{
  "permissions": {
    "ask": [
      "Bash(terraform apply *)",
      "Bash(terraform * apply *)",
      "Bash(terraform destroy *)",
      "Bash(terraform * destroy *)",
      "Bash(tofu apply *)",
      "Bash(tofu * apply *)",
      "Bash(tofu destroy *)",
      "Bash(tofu * destroy *)",
      "Bash(kubectl apply *)",
      "Bash(kubectl * apply *)",
      "Bash(kubectl delete *)",
      "Bash(kubectl * delete *)",
      "Bash(kubectl patch *)",
      "Bash(kubectl * patch *)",
      "Bash(kubectl scale *)",
      "Bash(kubectl * scale *)",
      "Bash(kubectl rollout *)",
      "Bash(kubectl * rollout *)",
      "Bash(helm install *)",
      "Bash(helm * install *)",
      "Bash(helm upgrade *)",
      "Bash(helm * upgrade *)",
      "Bash(helm rollback *)",
      "Bash(helm * rollback *)",
      "Bash(helm uninstall *)",
      "Bash(helm * uninstall *)"
    ]
  }
}
```

Claude Code applies `ask` and `deny` rules to every part of a compound
command, such as `terraform plan && terraform apply`. Its documentation
says these rules are not a security boundary: a wrapper script or another
program can still run the command. Branch rules gate repository changes,
not commands against live systems. Restrict live-write credentials and
deployment permissions separately; the `ask` rules keep a person in the
loop for the session actions they cover.

Cloud CLIs mix reads and writes under one command, so list their write
verbs too, for example `Bash(aws s3 rm *)` or `Bash(gcloud compute instances
delete *)`, or route cloud changes through infrastructure as code only.
