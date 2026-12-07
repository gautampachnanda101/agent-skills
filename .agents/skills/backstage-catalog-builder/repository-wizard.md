# Repository-first onboarding wizard

Use this workflow from an IDE or a CLI assistant. A user can supply a local
checkout or a repository URL for the service, and optionally a separate
repository or path containing organization-wide Backstage configuration.
The same repository can serve both roles, but its URL alone does not establish
which role it has. Reuse an explicit role from the request; if ambiguous,
inspect it read-only and ask which role it plays before proposing writes.

## 1. Discover before asking

- Identify available file, Git, source-control and shell tools; do not assume
  an IDE, MCP server, GitHub CLI, or Node.js exists. For a local checkout use
  its current revision and preserve uncommitted changes. For a URL, inspect
  provider metadata and the default branch read-only with authorized tools;
  record the commit, access limitations and whether the tree is complete.
  If a checkout is necessary, agree on a destination before cloning. Never
  infer that access errors or truncated results mean files are absent.
- Inspect the supplied configuration repository independently of the target.
  Find actual catalog descriptors and `Location` targets, app-config files,
  entity names and namespaces, kinds, owners, systems, annotations,
  TechDocs conventions and catalog rules. Follow accessible referenced local
  files within the approved scope. Distinguish files from a running catalog;
  a service repository without app configuration is not an app.
- Inventory the target at the chosen revision, including hidden files:
  existing `catalog-info.yaml`, other entity YAML, `mkdocs.yml` or
  `mkdocs.yaml`, documentation, CODEOWNERS, manifests, APIs, CI definitions,
  Terraform (`*.tf`, modules and environment configuration), and other IaC
  such as CloudFormation and Kubernetes. Read relevant files, not secret
  values, state files, generated directories or lockfiles indiscriminately.
  Track found, absent, blocked and not applicable separately.
- Build an evidence matrix with paths and, when possible, lines: ownership,
  deployable units, APIs, docs sites, pipeline stages and declared resources.
  A workflow is not evidence that a deployment succeeded; an IaC definition
  is not a deployed resource. A package dependency is not automatically a
  Backstage Component or a runtime dependency.
- Compare the target's existing entities and documentation with organization
  conventions. Propose additions and corrections, preserving identities,
  custom fields, comments, existing page content and file names. Do not
  assume `catalogue.yaml` is a standard file: discover actual descriptor
  names and use existing conventions, or propose `catalog-info.yaml`.

## 2. Discover GitHub App integrations

When GitHub access or an app integration is in scope, inspect the supplied
Backstage app's dependency manifests and lockfiles, configuration overlays,
deployment templates, and documented secret-reference names. Record the
Backstage and relevant plugin versions, configured GitHub hosts, existing
integration and authentication configuration, and any documented installation
scope. Inspect configuration structure without opening private keys, tokens,
client secrets, webhook secrets, or resolved environment values. Redact any
incidental secret values from evidence.

Do not treat a GitHub App used for repository access as proof that user
sign-in, catalog discovery, or webhooks are configured. Identify the requested
capabilities separately and inspect their actual wiring. Local configuration
is not evidence that an app exists, is installed, or has working permissions.
Read installation metadata remotely only with separately authorized access.

Consult the [official GitHub Apps integration guide](https://backstage.io/docs/integrations/github/github-apps/)
and configuration schemas or source matching the installed Backstage and
plugin versions before proposing exact keys or permissions. If those sources
are blocked or versions are unresolved, report the gap; propose the discovery
and decisions needed, not guessed permission lists or runnable configuration.
Never silently fall back to a personal access token.

Present an evidence-backed proposal with the host, capability, existing app
reuse or new-app decision, repository scope, minimum justified permissions,
needed configuration paths, and secret-reference names. Distinguish observed,
proposed and unverified values. Use only generic placeholders in examples;
never copy conversation-specific repository or organization details into
reusable documentation or fixtures.

Ask for approval before writing any configuration. App creation, manifest
submission, installation, permission changes, repository-scope changes,
credential generation or rotation, webhook setup, and remote access tests
each require explicit authorization for the particular action. Do not fetch
or generate a private key as part of read-only discovery. Supply secure
secret-manager or environment-reference instructions, never credential values
in files, chat, logs, URLs, or command arguments.

After approved edits, validate configuration against the version-matched
schema and existing repository checks. Run any authorized access test without
printing credentials. Report configuration validation, installation status,
repository access, discovery and sign-in as separate outcomes; mark each
unverified outcome explicitly.

## 3. Optional dependency extraction

When it would help identify manifests and dependencies, offer an optional
Renovate CLI extraction, not a fictional Renovate SDK or a substitute for
source inspection. First inspect available Node.js, npm and Renovate versions,
Renovate configuration, and the current official CLI requirements. Check
whether configuration extends remote presets or uses private registries.
Explain potential network access, package execution, logs, and license and
obtain approval before installing or running it. Do not pass credentials in
arguments or publish logs containing sensitive data.

With an approved installed or explicitly version-pinned Renovate CLI, run in
the target checkout using the documented local platform with
`--platform=local --dry-run=extract`. Do not use the normal hosted platform,
autodiscovery, update or PR creation. The local platform cannot resolve
`local>` presets; extraction may fail or omit files due to configuration,
permissions, supported managers or version differences. Treat output as
candidate evidence, cite the originating manifest and verify it directly.
If `npx` needs to download a package, obtain separate approval for that
download; do not run `npx` with an unpinned package or auto-install it.
If unavailable or blocked, report the gap and continue with source inspection.
See the [Renovate local platform documentation](https://docs.renovatebot.com/modules/platform/local/).

For example, after the user approves an exact version and its download, set
`RENOVATE_VERSION` to that version and run from the target checkout:

```sh
test -n "$RENOVATE_VERSION" && npx --yes --package="renovate@$RENOVATE_VERSION" renovate --platform=local --dry-run=extract
```

This is not an offline command. Verify the approved version's requirements and
flags before running it; a dry run is not a network-isolation guarantee.

## 4. Optional Backstage repository CLIs

When the target is a Backstage application or package workspace, inspect its
root and package manifests, lockfile, package-manager declaration, scripts and
local binaries before proposing a Backstage CLI. Distinguish these tools:

- `@backstage/cli` supplies the normal `backstage-cli repo` lifecycle commands
  such as repository linting and building. Use only commands supported by the
  installed version and the repository's own scripts.
- `@backstage/repo-tools` supplies maintenance tools used by the Backstage
  repository and compatible package workspaces. Its
  `generate-catalog-info` command creates or reconciles Backstage package
  Component descriptors from package metadata and CODEOWNERS. It is not a
  general service-repository scanner, catalog API client or replacement for
  descriptor and backend validation.

Use an existing repository script or local binary at the version resolved by
the lockfile. Do not install the package globally, run an unpinned `npx`
command, or change a manifest or lockfile automatically. If the tool is absent
and its package-workspace behavior is useful, identify an exact compatible
version from version-matched Backstage sources, explain the package download
and file changes, and obtain approval before installation.

When you explain or propose these tools, name the package that supplies each
command (`backstage-cli repo` from `@backstage/cli`, or `backstage-repo-tools`
from `@backstage/repo-tools`) and say why the other one does not fit. End
with the checks that still follow a generated change: the bundled descriptor
checkers and backend validation, separately from registration and ingestion.

For `generate-catalog-info`, first verify that the workspace contains
Backstage packages with `backstage.role` metadata and that CODEOWNERS is
available. Run the installed command with `--dry-run` for a read-only preview,
or `--ci` when checking that existing package descriptors are synchronized.
Use the repository's package-manager invocation rather than assuming Yarn,
npm or pnpm syntax. The command without either flag writes files and therefore
requires approval for the exact target workspace. Preserve the pre-run
worktree state and inspect every resulting diff.

Treat generated names, types and owner mappings as candidate evidence.
New package descriptors may receive tool defaults such as an experimental
lifecycle; do not treat those defaults as confirmed business metadata. Preserve
unrelated descriptor content, reconcile the proposal with organization
conventions, and obtain confirmation before accepting generated changes. Then
run the bundled structural checkers and, where available, authorized Backstage
backend validation. A successful CLI run does not prove registration,
ingestion or UI rendering.

## 5. Propose, confirm, implement

Present one concise proposal identifying both repository roles and revisions,
the target output paths, existing files to extend, each suggested entity and
documentation site, evidence and confidence, gaps, and optional tool use.
Suggest owner mappings only when existing Backstage identities or confirmed
mappings support them. Ask only for missing decisions, including an output
destination if the target is remote, and whether to generate or update
TechDocs and modify app configuration. Never write unconfirmed values.

Once confirmed, produce the justified catalog descriptors, API references and
TechDocs configuration and pages using [scope-and-modeling.md](./scope-and-modeling.md)
and [techdocs-mkdocs.md](./techdocs-mkdocs.md). Preserve existing sites rather
than creating a parallel site. If only a recommendation was requested, report
the proposed diff and do not write. An inaccessible organization configuration
or unresolved required owner remains a blocker, not a fabricated default.
Registration, publishing, plugin installation and live system changes each
require separate authorization.

## 5. Verify

Run the YAML parser and bundled descriptor and TechDocs checkers described in
[verify-and-report.md](./verify-and-report.md), then build TechDocs when an
approved builder is available. Report files changed, source revisions,
evidence, limitations and whether each validation actually ran. Do not claim
registration, ingestion or rendering from locally generated files.
