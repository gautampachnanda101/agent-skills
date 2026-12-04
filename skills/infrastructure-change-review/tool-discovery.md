# Discover tools and versions before choosing checks

Use this guide for every infrastructure review, including mixed repositories.
File discovery gives candidates, not proof of the active deployment path.
Never claim universal IaC support or compatibility with every version.

## Inventory roots and execution paths

Start with the changed files, then identify their owning project roots,
workspace/environment, render inputs and any generated output. Inspect
repository rules, CI, Make targets and wrapper scripts without executing them.
Trace the actual deployment path; distinguish authored source, generated
templates and vendored modules. A monorepo may have independently pinned tools.

The bundled filename inventory can help:

```sh
node scripts/discover-iac.mjs /approved/repository
```

It reads directory entries only, skips symlinks and common generated
directories, and reports ambiguous or unsupported candidates. Inspect
nonstandard filenames and ignored directories when the approved scope
requires them. No recognized filename means no recognized candidate, not
proof that the repository has no IaC.

| Candidate | Inspect to establish actual use and version |
| --- | --- |
| Terraform or OpenTofu | `.tf` or `.tf.json`, `required_version`, `required_providers`, `.terraform.lock.hcl`, `.terraform-version`, `.opentofu-version`, CI setup and executable choice |
| Terragrunt or generated Terraform | `terragrunt.hcl`, `cdktf.json`, dependency locks, wrapper commands, generated roots and referenced modules |
| Kubernetes | Actual `apiVersion`/`kind`, target cluster version from approved evidence, CRD definitions and schema availability |
| Helm | `Chart.yaml` (`apiVersion`, `kubeVersion`, dependencies), `Chart.lock`, values, CI-selected Helm and target Kubernetes versions; chart/app versions are not Helm CLI versions |
| Kustomize | `kustomization.yaml`, `kustomization.yml` or `Kustomization`, bases, overlays and plugins; standalone Kustomize may differ from the version embedded in kubectl |
| Pulumi | `Pulumi.yaml` or `Pulumi.yml`, runtime dependencies and locks, CLI pin, stack references and providers; do not read stack secrets |
| CloudFormation, SAM, CDK | Template schema/type declarations, `samconfig.toml`, `cdk.json`, package locks and CI tools; rendered templates may require executing project code |
| Bicep or ARM | `.bicep`, `bicepconfig.json`, deployment-template schemas, resource API versions and Bicep/CLI pins |
| Ansible and other tools | `ansible.cfg`, collections/roles requirements, playbooks or other project markers and CI; identify coverage gaps rather than forcing files through Terraform checks |

These are discovery hints, not a promise of bundled validation for each engine.
The bundled risk scanner supports only selected Terraform and Kubernetes
patterns. Treat Helm and Kustomize source separately from rendered manifests.

## Resolve version evidence per root

Inspect `.tool-versions`, `mise.toml`, `.mise.toml`, `.terraform-version`,
`.opentofu-version`, package manifests/locks, container digests and CI setup
steps. Follow applicable ancestor configuration, not unrelated sibling pins.
Record paths and lines; do not expose credentials embedded in configuration.

For each tool and dependency distinguish:

1. Declared constraint, such as a minimum Terraform version.
2. Resolved dependency version, such as a provider in the lockfile.
3. CI-selected runtime version or immutable tool image.
4. Available local version, checked only after identifying a trusted binary.

A constraint is not an installed version; a lockfile does not necessarily pin
the IaC engine; a floating CI tag is not an exact release. Conflicting pins
need resolution. Report missing evidence rather than choosing latest. Do not
silently replace Terraform with OpenTofu or change providers, locks or pins.
Ask before installing/downloading tools or dependencies.

## Select checks safely

- Match the binary, language/schema and provider versions to repository
  requirements. Consult version-matched documentation when flags or behavior
  are uncertain. If it is unavailable, state the gap rather than guess.
- Prefer existing saved plans and rendered outputs with known revision,
  tool version, environment and inputs. A stale or unrelated artifact is not
  evidence for the current change. Plans may contain secrets; summarize with
  redaction, never dump them into reports or external tools.
- Terraform/OpenTofu initialization writes local files and may download or
  execute providers. Obtain authorization for the exact initialization mode;
  do not migrate backends, upgrade dependencies, rewrite locks or access state.
  Validation may require an already initialized working directory.
- Plan/preview operations can access backends, refresh state, execute data
  sources or project code and contact live infrastructure. `-lock=false`
  does not make a plan offline or harmless. Prefer supplied artifacts; obtain
  separate authorization before such execution and explain the side effects.
- Inspect Helm/Kustomize plugins, post-renderers, dependencies and remote
  bases before rendering. Do not enable plugins, execute hooks or fetch
  dependencies by default. Validate output against the intended Kubernetes
  version and available CRD schemas; missing CRDs remain coverage gaps.
- Treat Pulumi/CDK synthesis and preview as project-code execution, not plain
  parsing. For other engines use established repository validators only after
  inspecting their prerequisites, versions and side effects. If unsupported,
  give a bounded source review and explicitly unevaluated runtime semantics.
- Never apply, destroy, import, migrate state or change live resources.
  Existing host permission rules remain required; this guide is not a
  sandbox. Do not weaken them to make a review command run.

## Report coverage

Include one row per root/tool:

| Root/environment | Engine/wrapper | Declared constraint | Resolved dependency versions | CI version | Local version | Evidence | Check/result or gap |
| --- | --- | --- | --- | --- | --- | --- | --- |

Write `unknown`, `not applicable` or `not run` with a reason where appropriate,
not an invented default. List source review, rendering, schema validation,
plan analysis and live access separately. Report partial review when a
material tool, version, environment or generated artifact is unevaluated.
