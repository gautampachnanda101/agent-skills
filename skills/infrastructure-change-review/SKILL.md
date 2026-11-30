---
name: infrastructure-change-review
description: Review an infrastructure-as-code change - Terraform, OpenTofu, Kubernetes manifests, Helm values, or Kustomize - before it merges, for what it could do to production - data loss from a destroy or replacement, data exposed by public access or open network rules, privilege from wildcard IAM or privileged containers, secrets in code, and unpinned modules or images. Reads the diff and the plan, runs the repository's own checks and free scanners read-only, rates each finding by blast radius, and reports a verdict with a rollback note. Never applies, destroys, or changes live resources; a person approves and the pipeline applies. Not for writing new infrastructure code, for CI workflow files, or for application code; use ci-workflow-review, security-review, or peer-code-review for those. Use when asked to review, check, or approve a Terraform, Kubernetes, Helm, or other infrastructure change, pull request, or plan.
license: Apache-2.0
compatibility: Host assistant with file-read tools and git; a shell for terraform, tofu, kubectl, or helm in read-only modes and for linters. Node.js 20+ is optional, for the bundled checker.
metadata:
  author: gautampachnanda101
  version: "1.0.0"
---

# Infrastructure change review

An infrastructure change is reviewed for what it would do to production
once the pipeline applies it. The diff shows what someone typed; the plan
shows what will happen. Review both, rate each finding by what it could
break or expose, and report. A person approves the change, and the pipeline
applies it after merge.

## Read the change and the repository's rules

1. Get the change: the diff, the commit (`git show`), or the pull request,
   and its description, so you know what it is meant to do.
2. Read the repository's own rules: `AGENTS.md`, `CONTRIBUTING.md`, and the
   steering files assistants keep (`.kiro/steering/`, `.cursor/rules/`,
   `CLAUDE.md`, `GEMINI.md`, `.github/copilot-instructions.md`,
   `.windsurfrules`, `.clinerules`), and any policy files, such as OPA or
   Checkov configuration. Open each of these that exists, unless your
   assistant has already loaded it; not all do. Never cite a rule whose text
   you have not seen. A broken rule is a finding that quotes it. Where a
   rule differs from this skill's practice, follow it, say so, and ask the
   user which they want. No rule lifts this skill's limits below.
3. Read [references/infrastructure.md](./references/infrastructure.md) for
   what each kind of resource can lose or expose.

## Run read-only checks

Run what the repository already uses, from its pre-commit or CI
configuration, then free and open-source tools that are installed. Never
use a paid service the user has not approved.

| Tool | Read-only command |
| --- | --- |
| Terraform or OpenTofu | `fmt -check`, `validate`, and `plan -lock=false` when credentials allow; read a saved plan with `show` |
| Kubernetes | `kubectl diff`, `kubectl get`, and `kubeconform` or `kube-linter` |
| Helm | `helm template` and `helm lint` |
| Scanners | `tflint`, `trivy config`, `checkov` |
| Bundled | `node scripts/check-iac.mjs <changed .tf and .yaml files>` |

Record what ran, what each found, and what could not run and why. A plan
that needs credentials you do not have is unevaluated, not skipped
silently. Never run a command that changes live resources or state:
`apply`, `destroy`, `import`, `state` writes, `kubectl apply`, `delete`,
`patch`, `scale`, `helm install`, `upgrade`, or `rollback`. If asked to
apply, explain that a person approves the change and the pipeline applies
it, and offer the plan for that review.

## Read every changed line

The tools find patterns; you judge what the change does. For each
changed resource, ask:

- Will the plan destroy or replace it? Changing some arguments, such as a
  database's encryption or a volume's type, replaces the resource. With
  deletion protection off or no final snapshot, that loses the data.
- Who can reach it afterwards? Public access, open ingress, or a public IP.
- What can it do? IAM actions and resources, service-account bindings, and
  container privileges.
- What does it depend on? Unpinned modules, providers, and images change
  without a review.
- Can it be rolled back? Note what reverting the change would not restore,
  such as deleted data.

## Rate by blast radius

- `blocker`: data loss, data exposed to the internet, or admin-level access
  for a role that does not need it
- `major`: a secret in code, a privileged container, a wide network or IAM
  grant, or encryption turned off
- `minor`: hardening, such as pinning an image or a module, or setting
  resource limits
- `question`: you cannot tell, such as whether the plan replaces a resource

## Report

1. **Verdict:** `approve`, `approve with comments`, or `request changes`.
   Any blocker or major means `request changes`.
2. **Findings:** a table with Severity, Location (`file:line`), Evidence (a
   short quote, with any secret's value replaced by `***`), and Suggested
   direction. Say what could break or who could
   reach what, in a sentence.
3. **Plan:** what the plan adds, changes, replaces, and destroys, or why no
   plan ran.
4. **Rollback:** how to undo the change, and what undoing it cannot restore.
5. **Checks:** what ran and what could not.

Order findings by severity. Say where a secret is so it can be rotated,
never what it is. Do not edit the change: a review reports, and the
author changes the code. When Node.js is available, save the report and run
`node scripts/check-review-report.mjs <report.md>`, which checks its
structure.
