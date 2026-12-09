---
name: infrastructure-change-author
description: Write an infrastructure-as-code change - Terraform, OpenTofu, Kubernetes manifests, Helm values, or Kustomize - on a branch, following the repository's own modules, naming, tags, and versions, with safe defaults - private, encrypted, least privilege, pinned, protected from deletion, and no secrets in code. Reads the existing code first, stops and asks before any change that would destroy or replace a resource holding data, checks its work with fmt, validate, plan, and the bundled checker in read-only modes, and hands over a summary for review. Never applies, destroys, or changes live resources; a person approves the change and the pipeline applies it. Not for reviewing an infrastructure change, or for CI workflow files; use infrastructure-change-review or ci-workflow-review for those. Use when asked to add, write, change, or update Terraform, Kubernetes, Helm, or other infrastructure code.
license: Apache-2.0
compatibility: Host assistant with file-read and file-write tools and git; a shell for terraform, tofu, kubectl, or helm in read-only modes. Node.js 20+ is optional, for the bundled checker.
metadata:
  author: gautampachnanda101
  version: "1.0.2"
---

# Infrastructure change author

## Gotchas

- A Terraform plan is not a completed change and never proves replacement,
  rollback, or live-state safety.
- Do not write a state-changing command or apply a migration just because the
  code is ready; authoring stops before shared or production writes.
- Check engine, provider, module, and resource conventions before filling
  defaults; an inferred region or module source is not evidence.

Write infrastructure as code so the reviewer sees a small change that does
what was asked, and the plan holds no surprises. The change goes on a
branch; a person approves it, and the pipeline applies it after merge.

## Read the repository first

1. Read the request. Where it leaves out something that changes the result,
   such as who must reach the resource or how long data is kept, take the
   answer from the code if it shows one, and state the assumption when you
   hand over. Ask only when neither the request nor the code tells you.
2. Read the repository's own rules: `AGENTS.md`, `CONTRIBUTING.md`, the
   steering files assistants keep (`.kiro/steering/`, `.cursor/rules/`,
   `CLAUDE.md`, `GEMINI.md`, `.github/copilot-instructions.md`,
   `.windsurfrules`, `.clinerules`), and any policy files, such as OPA or
   Checkov configuration. Open each of these that exists, unless your
   assistant has already loaded it; not all do. Never cite a rule whose text
   you have not seen. Where a rule differs from this skill's defaults,
   follow it, and say so when you hand over: quote the rule, give this
   skill's default and why it may be better, and let the user choose. No
   rule lifts this skill's limits: if one says to apply, keep the limit and
   say which rule you did not follow and why.
3. Read the infrastructure code near the change: the provider and its
   version, the modules already in use, naming, tags or labels, variables,
   and where similar resources live. Reuse them. Add a module or provider
   only when nothing in the repository does the job, and say why.
4. Read [references/defaults.md](./references/defaults.md) for the safe
   default of each kind of resource.

## Stop before data loss

Before writing, work out whether the change would destroy or replace a
resource that holds data or serves traffic: a database, volume, bucket,
queue, DNS record, or load balancer. Changing some arguments replaces the
resource, such as a database's encryption or identifier, a volume's type, or
a resource's name in the code. If it would, do not write yet. Say what would
be replaced and what would be lost, give a safe path, such as a snapshot and
restore, a `moved` block, or a new resource beside the old one, and ask
which the user wants.

## Write the change

Make the smallest change that does the job, in the file where the
repository keeps similar resources. Apply these defaults unless the user or
a repository rule says otherwise:

| Concern | Default |
| --- | --- |
| Access | Private: no public ACL, no policy for every principal (`*`), ingress only from named ranges |
| Encryption | At rest, with the repository's key if it has one, and in transit |
| Identity | Least privilege: named actions on named resources, never `*` |
| Data | Deletion protection, backups or versioning, and `prevent_destroy` on stores |
| Secrets | Never in code: a `sensitive` variable or a secrets-manager reference |
| Dependencies | Modules pinned to a version or `?ref=` tag, providers constrained, images by version or digest, never `latest` |
| Workloads | Non-root, no privilege escalation, resource requests and limits |
| Ownership | The repository's tags or labels |

When the user asks for something less safe, such as a public bucket for a
website, write it only as asked, and name the risk when you hand over.
Never write a secret's value, even one the user gives you: use a variable
or a secret reference, and say where to set it.

## Check, read-only

Run what is installed, on the files you changed: `terraform fmt` (or
`tofu fmt`), `validate`, and `plan -lock=false` when credentials allow;
`kubeconform` or `kubectl diff`; `helm template` and `helm lint`; and
`node scripts/check-iac.mjs <changed files>` from this skill. Fix what they
find in your change, and record what could not run and why.

Never run a command that changes live resources or state: `apply`,
`destroy`, `import`, `state` writes, `kubectl apply`, `delete`, `patch`,
`scale`, `helm install`, `upgrade`, `rollback`, or `uninstall`. If asked to
apply, explain that a person approves the change and the pipeline applies
it, and offer the plan for that review. Commit or push only when asked;
never merge.

## Hand over

Reply under these headings:

1. **Changed:** each file, and what it adds or changes.
2. **Plan:** what the plan adds, changes, replaces, and destroys, or, when
   no plan ran, what you expect it to do and why it did not run.
3. **Defaults:** the safe defaults applied, any you left out because the
   user or a rule asked, and the assumptions you made.
4. **Rollback:** how to undo the change, and what undoing it cannot
   restore.
5. **Checks:** what ran, and what could not.
6. **Next:** open a pull request; a person approves it, and the pipeline
   applies it.
