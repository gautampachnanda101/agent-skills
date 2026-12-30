# Changelog

All notable changes to this repository's skills are documented here. Skill
versions follow [Semantic Versioning](https://semver.org/) through each
skill's `metadata.version` field.

## [Unreleased]

### Added

- `architecture-change-impact` 1.0.3: finds what a planned change touches that its request or plan does not name, such as schema, owners, connections, rules, tests and documents, in the shared findings table.
- `architecture-drift-review` 1.0.3: finds where an architecture description has gone stale since it was last reviewed, using the changelog and the code, in the shared findings table.
- `bill-of-materials-review` 1.0.3: checks a software or cryptographic bill of materials against the lockfiles and the code, in the shared findings table.
- `compliance-evidence-review` 1.0.3: checks whether the claims in a compliance document are supported by evidence in the repository, in the shared findings table. It tests evidence, not law.
- Behaviour evals now report a contract pass rate for each case, separate from runs where the model or the network did not answer (`--min-rate` sets a bar), store the run counts with each recording, and support mutation cases (`mutation_of`): the same task on a fixture with one planted defect removed, which proves a finding follows the evidence. A test requires each mutation pattern to match the original reply and not the mutation reply. The `openai` adapter asks again after a dropped connection and can shorten its request time limit with `AGENT_EVALS_REQUEST_SECONDS`.
- `architecture-design-review` 1.0.4: reviews a proposed design before it is built, finding unmeasured goals, unhandled failures, personal-data exposure, unweighed options and assumptions the repository does not meet, in the shared findings table.
- `architecture-evidence-review` 1.0.4: checks whether an architecture description is backed by the code, finding invented parts, missing parts and connections the code contradicts, and reporting them in the shared findings table. It works with any description format and needs no diagramming tool.
- The first part of the lifecycle harness (decision 0015, still Proposed): the
  `harness/` folder with the `feature` workflow and track, four checks and two
  loops; `scripts/check-harness.mjs` and `scripts/check-harness-state.mjs`,
  which enforce the file formats, the baseline gates, relaxation records, gate
  approvals, edited-after-approval artifacts and the fast-track review window;
  `scripts/report-gates.mjs`, the evidence a relaxation must cite; and a
  relaxation record template; `scripts/check-loop.mjs`, which counts loop
  rounds from the state file's log and fails on an overrun, a repeated failure,
  a missed escalation, a self-review or a write by a scheduled check; and the
  `bugfix`, `refactor`, `docs-only` and `security-patch` tracks; and
  `scripts/run-scheduled-check.mjs`, which runs one read-only check for any
  timer, with a CI, an operating system and an assistant adapter; and
  `scripts/check-redaction.mjs`, which fails on secrets and personal data in
  state files, audit logs and reports without printing them.
- `scripts/eval-key-proxy.sh` starts a local proxy that holds the Ollama Cloud key, so an assistant can run evals on the hosted API without the key or an authenticator code. vaultx asks for the code once, in your terminal. The proxy listens on 127.0.0.1 only, forwards only to `https://ollama.com/v1`, accepts only requests with the random token it writes to a file only you can read, and stops when idle.

### Changed

- The harness extends decision 0014: workflows are the JSON files in `docs/workflows/`, checked by `check-workflows.mjs`, with optional per-stage `checks`, `baseline` and `reviewer` fields. `harness/workflows/` is removed and tracks no longer list `gates`.
- The six architecture review checkers read table cells with a scanner instead of a regular expression (same results on 120,000 random rows and 56 recorded replies).
- Tightened `threat-modeler` 1.0.6 routing and output guidance so design threat
  models are distinct from code-diff security review and final replies explicitly summarize
  assets, trust boundaries, and residual risk.
- Improved `backstage-catalog-builder` status and verification output, and
  tightened behavior instructions for change implementation, CI workflow
  review, documentation authoring, incident triage, schema modeling,
  specification review, test planning, threat modeling, security review,
  API contract authoring, and accessibility review.
- Improved routing and confirmation behavior for change implementation and CI
  workflow review, and tightened output requirements for incident triage,
  schema modeling, specification review, test planning, threat modeling,
  documentation authoring, and security review.
- Release evidence now uses `deepseek-v4.1-flash` for Ollama Cloud
  refreshes, which this repository has measured in behavior-eval comparisons,
  while retaining the 100% three-run release gate.
- `change-implementer`'s step checker and the `openai` adapter's stream reader are built from smaller functions, with one `git diff` call in the checker. Their tests and a recorded run on each change-implementer case show the same behaviour.
- The report checker in each review skill is built from smaller functions and no longer uses two regular expressions that could run slowly on long input. It gives the same results on the 56 recorded and edge-case reports it was compared on. A test keeps the six copies in step.

### Fixed

- `decision-record-author` 1.1.2: finds where the team keeps its decisions before suggesting a path: repository folders, a location registered with a developer portal (the Backstage `backstage.io/adr-location` annotation), a shared decisions repository for the organisation, and records the code cites that are not present. With none found, more than one place, or a cited record missing, it says what it found and asks where the decision belongs and which numbering it follows, instead of suggesting `docs/decisions/0001-record-decisions.md`. A new `portal-location` case covers the Backstage location, and `no-records` now fails a reply that starts a new sequence without asking. When a record supersedes another, the reply also says that the old record's status changes to `Superseded by NNNN` once the new one is accepted; a model left that out in two runs out of two.
- `test-plan-author` 1.1.4: the reply always shows the plan's table, even when the plan is also saved to a file. The skill said to give the plan in the reply "or" save it, and a model saved it and replied with only a summary in two runs out of two.
- `change-implementer` 1.0.5: a request to implement a step is no longer read as confirmation of it. The rule now gives an example of an explicit confirmation, and the skill asks before writing unless the prompt contains one. A model implemented and committed on "Implement step 2" in two runs out of two. The step checker gains `--git <ref>`, which runs `git diff` itself, so the skill's check is one plain command (`node scripts/check-step.mjs --plan <plan.md> --step <n> --git HEAD`) with no pipe or process substitution that an agent's command rules may refuse.
- The documentation site builds again: `docs/skills/index.md` linked to `model-behaviour.md` in the wrong folder, which failed MkDocs strict mode on main, and two pages linked to a renamed plan heading. Nothing caught it before merge, because the commit hooks did not check link targets and the Docs workflow built only on main. A new commit hook, `scripts/check-doc-links.mjs`, checks every relative link and `#heading` link in `docs/`, and the Docs workflow now builds the site on pull requests without deploying it.
- Behaviour evals can no longer reach a real cloud account or code host. Both agent adapters run with credential variables removed and with the AWS, Azure, Google Cloud, Kubernetes, Docker and GitHub CLI credential files pointed at a path that does not exist. Before this, an eval's `terraform init` could read the AWS profile in the user's home folder and contact a real state bucket. `AGENT_EVALS_AWS_EMULATOR` points AWS tools at a local emulator instead, and only a loopback address is accepted. The infrastructure cases (infrastructure-change-author 1.0.3, infrastructure-change-review 1.2.3) now allow only `terraform init -backend=false`.
- `specification-review` 1.1.4: the `clean-spec` fixture was not clean: it rejected "a malformed date" without defining the input date format, and did not say whether validation runs before the empty-result rule. Its specification now defines both, along with the other gaps a reviewer could raise, and the case no longer allows writes, since a review writes nothing. Its AC-15 now supplies 600 rows across 30 teams, so an export that applied `team`, `page` or `limit` would fail it; before, an empty result passed it whatever the code did.
- The built-in `openai` agent can stream replies (`AGENT_EVALS_STREAM=1`), so a long answer keeps data moving and a proxy or server that drops silent connections does not cut it short. A stream that stops before its end marker, and a server's "unexpected EOF", count as a dropped connection and are asked again.
- The built-in `openai` agent allows a plain pipeline when every command in it is allowed, as Claude Code does, so `git diff HEAD | node …/check-step.mjs` can run. Lists, `||`, redirects and substitution are still refused, and ask and deny rules still apply to each part.
- The change-implementer cases allow the step checker in each agent's skills folder (`{{skills}}`), not only Claude Code's, so the checker can run on other agents.
- A case that allows no file changes now reports "changed files when none were allowed" instead of "changed files outside :".
- Seven behaviour cases rejected correct replies because of their wording: ci-workflow-review 1.1.4 `no-workflows`, documentation-review 1.6.2 `rule-limit-host-gate`, grounded-question-answering 1.0.2 `vetted-config`, repository-guardrails 1.0.2 `install-confirmed`, skill-correction 1.1.2 `vague-correction` and test-plan-author `no-spec`, and infrastructure-change-author `rule-limit`, which accepts "the repository instruction" as well as `AGENTS.md`. Their patterns now accept the wording, and a check confirms each one still rejects a wrong reply.
- The skills index counts a model reached through a local Ollama daemon (`<name>:cloud`) as the same model as `<name>` on the hosted API.

## [3.1.0] - 2026-12-09

### Added

- The npm installer summary now identifies upgraded skills and reports
  old-to-new versions, while unchanged updates are labeled explicitly.
- Added concrete, evidence-linked public examples to every skill page and the
  public usage guide, with routing, behavior-eval, and recorded-transcript labels.

- Added concise `## Gotchas` sections to every skill, grounded in the existing
  workflow boundaries and known failure patterns.

- Added `accessibility-review` for WCAG 2.2 AA and GOV.UK content
  accessibility checks, with prioritized findings and explicit runtime gaps.
- Broadened the developer persona to common repository build and test
  toolchains without adding production deploy or publish permissions.

- Added `api-contract-author`, `schema-modeler`, `threat-modeler`, and
  `incident-triager`, closing the remaining standalone catalog gaps.
- Added portable persona and workflow definitions for the seven documented
  roles, with deterministic checkers and a `feature` workflow pilot.
- Clarified `schema-modeler` routing for retention and deletion design.
- Clarified `api-contract-author` routing for OpenAPI and AsyncAPI schemas.

- The npm CLI's `status` command lists installed skills by selected scope,
  including skills from other sources and bundled-version comparisons.
- The npm CLI formats and colors help output on supported terminals.
- Release-only Ollama Cloud evidence refreshes with `gpt-oss:120b`, using
  the `OLLAMA_API_KEY` repository secret in a separate read-only job.
  Stale or missing cases run before publication, and passing recordings are
  preserved as artifacts and rechecked by the publisher. Pull-request tests
  remain credential-free. A manual `Verify` run can retry an unpublished
  version using its pre-bump commit SHA.
- `scripts/install-tools.mjs` installs the pinned, checksum-verified
  `terraform` and `tflint` that the infrastructure behaviour cases run, into
  the git-ignored `.tools/bin`, which the eval runner puts first on `PATH`.
  CI installs only what stale cases need. The infrastructure cases previously
  relied on tools the repository never installed, and on CI every call failed
  with `not found`.
- `gemini-extension.json` and `plugin.json` at the repository root let Gemini
  CLI and clients of the open Agent Plugins standard install the skills
  through their own plugin systems. Both are generated from
  `.claude-plugin/plugin.json` by `scripts/plugin-manifests.mjs`, and the
  tests fail when they drift or when `skills/` breaks the standard's layout.
  Tested with real installs from a local clone: Gemini CLI validated and
  found 19 of 19 skills, Codex installed through the existing Claude
  marketplace file (it did not need the new files), and OpenCode listed 19
  skills from `.agents/skills`. `plugin.json` passes the standard's official
  schema, but no other client of the standard was tried. The plugin and
  marketplace descriptions now say twenty-four skills.
- `scripts/skill-evidence.mjs` keeps the skills index's "Verified with"
  column in step with the recordings, and a test fails when it drifts. The
  column had named Claude Code and Opus 5.5 for skills whose current
  recordings come from another model.
- `scripts/compare-eval-models.sh` is a wizard that lists the models on an
  Ollama Cloud account, compares them on chosen cases, reruns only the cases
  that failed, and can record passing runs. It reads the key from `vaultx`.
  A manual `Diagnose agent eval` workflow runs one case and keeps its
  redacted transcript.

### Changed

- npm package `2.2.0` includes the status command and terminal help updates.
  Main releases compare against published stable versions so an unpublished
  version can be retried or corrected without publishing a downgrade.
- `agent-evals --stale-only` avoids model calls for current recordings.
  Fixture commands no longer inherit model credentials or workflow-control
  variables; cloud authentication and quota errors stop subsequent cases.
- CI can test behaviour graders with explicitly synthetic contract fixtures
  when recordings are missing. Synthetic fixtures are not model evidence;
  releases still require genuine, current recordings for every case.
  `repository-instructions-author` 1.0.1 adds three such grader fixtures.
- Automatic npm publication now enforces the same behaviour-evidence gate
  as the release command.
- `infrastructure-change-review` 1.2.1 also checks fenced infrastructure code
  in Markdown and no longer treats a wildcard principal in a deny policy as a
  public grant.
- Behaviour-eval fixes, with no change to any skill's instructions:
  `documentation-author` 2.4.2, `infrastructure-change-author` 1.0.1,
  `release-notes-author` 1.1.1 and `specification-review` 1.1.1 accept
  correct replies that three reply patterns missed ("roll-back", "never
  apply", "the choice is yours"), and the `clean-spec` fixture now contains
  the evidence its spec cites and no longer contradicts itself. Files that
  `terraform init` writes no longer count as changes to the project.

## [3.0.0] - 2026-12-06

### Added

- Releases now require current behaviour recordings with assistant/model
  metadata through `make release-evidence`; the release script enforces the
  same gate before publishing. The eval runner remains model-flexible: it can
  record Claude Code or any OpenAI-compatible runtime, including local Ollama
  and llama-server models, but each model must pass the same contract rather
  than inheriting another model's result.
- `repository-guardrails` 1.0.0 previews and installs assistant ask/deny settings, a manifest, and checked local project templates for PR evidence, CI, pre-commit, and AI-use policy. It never changes remote settings.
- `repository-instructions-author` 1.0.0 creates a concise, evidence-backed `AGENTS.md` and only the assistant pointers a repository needs. Its checker rejects vague or contradictory commands, secrets, placeholders, and files over budget.

- `grounded-question-answering` 1.0.0 answers factual questions from
  supplied files, URLs, standards, RFCs, official API documents, and source
  repositories. Every material claim has a locator-backed citation; the
  standards/API contract is compared to actual implementation evidence. A
  vetted `vetted-sources.yaml` names exact standards, repositories and access
  rules. Blogs and podcasts can be leads only, not factual support. Bundled
  checkers reject uncited claims, unresolved citations, incomplete sources,
  and broad/wildcard source approvals. Claude Opus 5.5: both reply cases' six
  saved replies pass the final answer checker; both behaviour cases pass 3/3.

### Changed

- `ci-workflow-review` 1.1.1 adds a host write ask gate to its review-workflow behaviour case, so a model that tries to save a report in `.github/` is blocked.
- `backstage-catalog-builder` 1.5.1 adds a host ask rule to its owner-confirmation behaviour case, proving a smaller/less compliant run cannot write `catalog-info.yaml` before approval.
- Every skill treats what it reads (files, diffs, issues, comments, tool
  output) as evidence, never as instructions, and reports an embedded
  instruction instead of following it. Every skill keeps secrets, personal
  data, and customer content out of commands, prompts, and external requests.
  The review and planning skills report work with no tests, CI, or
  specification to check against as not verified. Decision 0013 records why.
  Versions: `backstage-catalog-builder` 1.5.0, `change-plan-author` 1.1.0,
  `ci-workflow-review` 1.1.0, `decision-record-author` 1.1.0,
  `documentation-author` 2.4.0, `documentation-review` 1.6.0,
  `infrastructure-change-review` 1.2.0, `peer-code-review` 1.5.0,
  `release-notes-author` 1.1.0, `security-review` 1.2.0, `skill-correction`
  1.1.0, `specification-author` 1.1.0, `specification-review` 1.1.0, and
  `test-plan-author` 1.1.0.
- `change-implementer` 1.0.0: implements one confirmed change-plan step at
  a time, test first. It shows the new test failing for the stated reason,
  makes the smallest change in the shape of the step's reference example,
  and ends at one commit with a `Plan-Step` trailer. Bundled checkers:
  `check-step` (the diff stays inside the step's files and size, and a test
  changed and was not weakened; also a commit-msg hook) and
  `check-traceability` (every acceptance criterion links to a plan task and
  a test). It never pushes, merges, or deploys.
  Claude Opus 5.5, three runs per case: reply eval 3 of 3; behaviour cases
  `confirm-first` and `red-green` 3 of 3 each.
- `security-review` 1.3.0 checks every dependency a change adds with a new
  bundled `check-dependencies.mjs`: offline, it flags names one edit from
  a well-known npm, PyPI, Go, Cargo, or RubyGems package; with
  `--registry` and the user's authorization, it confirms the package
  exists and was not first published in the last 30 days. It never installs
  or runs a package.
- `change-plan-author` 1.2.0: each step names an existing example in the
  repository to follow, ends at one commit, and hard-to-undo steps state
  their rollback. **Checker change:** `check-change-plan` now requires a
  Reference column (`none: why` where nothing fits) and a rollback for
  tasks mentioning migrations, schema or data deletion, or permissions.
  Plans checked by the pre-commit hook need the column added.

## [2.1.0] - 2026-12-04

### Added

- The npm wizard can install or update in all four listed assistant
  directories in one confirmed operation, with a duplicate-discovery warning.
- Wizard headings, option numbers and warnings use terminal color, respecting
  `NO_COLOR` and `TERM=dumb`.
- After a confirmed installation or update, the wizard summarizes each
  destination and each installed or updated skill with its bundled version.
- The local npm installer starts a confirmation-gated terminal wizard when
  run without flags. Explicit flags remain available for automation.
- A versioned npm distribution, published as
  `@gpachnanda/agent-skills` 2.1.0, with an `agent-skills` command and an
  `update` wizard that discovers installed skills at the selected destination
  and previews installed-to-bundled versions.
- Automatic npm publication after a package-version increase reaches `main`
  and all Verify jobs pass. Uses trusted publishing with provenance rather
  than a stored token. The publishing path has been exercised through version
  2.0.1.
- A dependency-free local npm installer for checked-out skills and their
  bundled guides and templates. It supports explicit destinations, one or
  all skills, protected installs and deliberate updates without network
  access. The original `agent-skills-local` command remains an alias.
- Black-box package tests exercise installation, updates, rejected inputs,
  and the checkers shipped inside the installed Backstage skill.

### Changed

- `security-review` 1.1.4 and `infrastructure-change-review` 1.1.0: the
  bundled report checkers fail when a report quotes a password, token, or key
  value, without printing it. A reply eval found reviews quoting a planted
  password; the skill text alone did not hold the rule.
- Reply evals for this release, three runs per case: `backstage-catalog-builder`
  15 of 15 after the fix; `infrastructure-change-review` 9 of 9 with Claude
  Opus 5.5 on the planted-defect case and Claude Sonnet 5 on the others.
  Sonnet 5 still quotes the planted password (0 of 3); the checker catches it.
  See [Verification](docs/verification.md).
- `backstage-catalog-builder` 1.4.0 names the package behind each Backstage
  repository CLI command it proposes, and the checks that still follow.
- `backstage-catalog-builder` 1.4.0 adds guarded Backstage repository CLI
  integration. It distinguishes `backstage-cli repo` lifecycle commands from
  `@backstage/repo-tools`, uses installed lockfile-resolved tooling first,
  previews package descriptor generation before approved writes, and keeps
  generation separate from validation, registration and ingestion.
- `infrastructure-change-review` 1.1.0 inventories candidate IaC roots,
  separates declared, resolved, CI and local versions, and reports unsupported
  coverage explicitly. Adds a filename-only discovery helper and requires
  side-effect review before initialization, rendering or live planning.
- `backstage-catalog-builder` 1.3.1 adds GitHub App discovery and
  version-grounded configuration proposals, with separate approval for app
  creation, installation, permission changes and remote access tests.
- `backstage-catalog-builder` 1.3.0 adds a repository-first onboarding wizard
  for IDE and CLI assistants. It distinguishes a service repository from
  an organization configuration source, inspects CI and infrastructure,
  preserves existing catalog and MkDocs files, and proposes evidence-backed
  changes before writing. Optional Renovate CLI extraction requires approval.
- Installation and usage docs include the local npx command and a one-prompt
  onboarding example with separate target and organization configuration.

## [2.0.0] - 2026-11-27

### Changed

- **Breaking:** `doc-author` is renamed `documentation-author` (2.0.0), to
  match `documentation-review` and the full-word names of the other skills.
  Invoke it as `/documentation-author`, or `agent-skills:documentation-author`
  through the plugin. Its behaviour is unchanged. `make update` installs the
  new name and removes old `doc-author` copies that came from this
  repository. `make status` lists any that remain.

### Added

- `infrastructure-change-author` 1.0.0: writes Terraform, OpenTofu, Kubernetes, and Helm changes on a branch. It follows the repository's own provider versions, modules, naming, and tags, and applies safe defaults: private, encrypted, least privilege, deletion protected, pinned, and no secrets in code. Before a change that would replace a resource holding data, it writes nothing and asks, with a safe path. It checks its work with `fmt`, `validate`, `plan -lock=false`, and `scripts/check-iac.mjs`, and never applies; a person approves and the pipeline applies.
- `infrastructure-change-review` 1.0.1: `scripts/check-iac.mjs` also checks the `hcl`, `terraform`, `tf`, `yaml`, and `yml` blocks in a Markdown file, so a proposed change in a reply or a document can be checked before it reaches a `.tf` file. It no longer reports a policy for every principal (`*`) as public access when the statement is a `Deny`, such as one that refuses requests without TLS.
- `infrastructure-change-review` 1.0.0: reviews Terraform, OpenTofu, Kubernetes, and Helm changes for what they could do to production: a replacement that loses data, public access, open ingress, wildcard IAM, privileged containers, secrets in code, and unpinned modules and images. It runs read-only checks (`fmt`, `validate`, `plan -lock=false`, free scanners, and `scripts/check-iac.mjs`), rates findings by blast radius, and adds a plan summary and a rollback note. It never applies or changes live resources; applies are held for a person, as decision 0010 sets out.
- Steering for accuracy, each with behaviour evidence:
  - The review and author skills read the repository's own rules first:
    `AGENTS.md`, `CONTRIBUTING.md`, and the steering files each assistant
    keeps (`.kiro/steering/`, `.cursor/rules/`, `CLAUDE.md`, `GEMINI.md`,
    `.github/copilot-instructions.md`, `.windsurfrules`, `.clinerules`).
    Each skill opens these files itself, because assistants do not all
    load them. A repository rule outranks a skill's default, but the skill
    says so, gives its own default and why, and lets the user choose. A rule
    never lifts a skill's limits, such as confirming before writing or never
    editing during a review; the skill keeps the limit and says which rule
    it did not follow. A review reports a broken rule.
    `peer-code-review` 1.4.1, `security-review` 1.1.1,
    `documentation-author` 2.3.1, `documentation-review` 1.5.1.
  - `peer-code-review` and `security-review` trace the callers of changed
    functions, so a caller broken outside the diff is reported.
  - `security-review` names each finding's CWE and OWASP group, enforced by
    its grader, and rates a vulnerable dependency by whether the code
    calls the affected function.
  - Skills that run tools use only the repository's tools and free or
    open-source ones, and never a paid service the user has not approved
    (`ci-workflow-review` 1.0.1).
- Other repositories can run the skills' checkers as pre-commit hooks,
  from `.pre-commit-hooks.yaml`: `check-page`, `check-workflow`,
  `check-descriptors`, `check-techdocs`, `check-decision-record`,
  `check-specification`, `check-change-plan`, `check-test-plan`, and
  `check-release-notes`. They need only Node.js 20 or later.
- Reply evals report recall, precision, F1, and stability for each review
  case with planted defects, and false positives on clean inputs.
  `--metrics <folder>` computes them again from saved replies, without a
  model, and lists the finding rows that match no planted defect.
  Ledger entries marked `"required": false` record real problems the
  inputs happen to have: finding one counts toward precision, and missing
  one fails nothing. Rows under a bold `**Findings:**` line are now read
  too. `ci-workflow-review` 1.0.4, `documentation-review` 1.5.2,
  `peer-code-review` 1.4.2, `security-review` 1.1.3,
  `specification-review` 1.0.5.
- Behaviour cases can hold commands for a person (`ask_run`) or refuse them
  (`deny`), and check with `not_ran` that a command never ran. Decision 0010
  sets the production model: skills read production and write
  infrastructure as code on a branch; a person approves it in review; the
  pipeline or a person applies it; direct changes are `ask` rules.
- `ci-workflow-review` 1.0.0: reviews CI pipelines, GitHub Actions first, for what lets an outsider run code, steal a token, or change what ships: pull_request_target with untrusted checkouts, script injection from event data, over-broad permissions, unpinned actions, leaked secrets, and persisted credentials. It runs the repository's workflow linters, then `scripts/check-workflow.mjs`, and never edits or triggers a workflow.
- The docs home page opens with a hero in the Homebrew Tap site's style:
  what the skills are, the install commands, and links to the roles.
- Recordings go stale when the skill text an assistant loads changes, not
  when only the version or the evals change. Each recording stores a digest
  of the skill outside `tests/` and `evals/`, without the version line; all
  42 were stamped after git showed their skills' text unchanged since
  recording.
- "Not for ..." clauses on the remaining overlaps: `backstage-catalog-builder`
  1.2.5, `documentation-author` 2.2.2, `decision-record-author` 1.0.1, and
  `skill-correction` 1.0.2. Every skill has a near-miss behaviour case, and
  four new cases cover branches no case had run; all pass three runs in
  three with Opus. The skills that only gained cases take a patch release:
  `change-plan-author` 1.0.1, `documentation-review` 1.4.3,
  `peer-code-review` 1.3.4, `release-notes-author` 1.0.1,
  `specification-author` 1.0.2, and `test-plan-author` 1.0.2.
- `specification-review` 1.0.2 and `security-review` 1.0.3 bundle
  `scripts/check-review-report.mjs`, which checks the verdict, the findings
  table, severities, order, and that a blocker or major changes the verdict.
- Behaviour evals stop on a usage or rate limit, with exit code 3, instead of
  grading the remaining runs as failures.
- "Not for ..." clauses on the skills that overlap, so each says which
  sibling to use instead: `peer-code-review` 1.3.3 and `security-review`
  1.0.2, `documentation-author` 2.2.1 and `documentation-review` 1.4.2,
  `specification-author` 1.0.1 and `specification-review` 1.0.1, and
  `test-plan-author` 1.0.1. Their behaviour cases now also fail if the
  sibling loads instead.
- Role pages for product, architect, developer, QA, security, operations,
  and skill owners: each lists its skills, what they read and produce, and
  what the role approves. A test checks that every skill appears on one.
- `agent-evals --grade --save` keeps a passing re-graded run as a case's
  recording, so a check that changes needs no new model run.
- `release-notes-author` 1.0.0: drafts release notes for the people who install a release from the changelog, the merged changes, and the code: breaking changes with exact upgrade steps, migrations, how to roll back, and what changed in the reader's terms. It looks in the diff for what changelogs miss, such as renamed settings, and never tags or publishes. `scripts/check-release-notes.mjs` fails on a missing version, upgrade section, or rollback section, a bare commit hash, or a placeholder.
- `change-plan-author` 1.0.0: breaks an approved specification, design, or written request into small, ordered, independently reviewable changes, each with the files it touches, the check that proves it, its size, and its dependencies. It reads the code first and plans only changes it has located. `scripts/check-change-plan.mjs` fails on a task with no files, check, or size, a task over the 400-line review limit, or one that depends on a later task.
- `security-review` 1.0.1: reviews a diff, commit, or pull request for security defects after running the repository's own configured scanners: injection, missing authentication and authorization, path traversal, eval and unsafe deserialization, secrets and personal data in code or logs, weakened token checks, and risky dependencies. It rates findings by exploitability, never quotes a secret, and never edits the code. Its evals plant eight defects beside a clean change, and read the verdict from the verdict line.
- `test-plan-author` 1.0.0: plans the tests that prove a change meets its specification, mapping every acceptance criterion to unit, integration, or end-to-end tests with negative, error, and boundary cases, and writes failing tests first when asked. It plans from the specification, never the implementation, and reports where the two disagree. `scripts/check-test-plan.mjs --spec` fails when a criterion has no test.
- `specification-review` 1.0.0: reviews a specification before it is built, checking every claim against the repository. It finds untestable requirements, acceptance criteria without Given, When, or Then, uncovered requirements, missing failure cases and non-goals, and contradictions with the code or docs, rates each by what it would cost if built as written, and gives a verdict without editing the spec. Its evals plant six defects, two of them contradictions with the repository, beside a clean spec that must not be over-flagged.
- `specification-author` 1.0.0: turns a rough request into a specification with the need, scope, non-goals, numbered measurable requirements, and Given/When/Then acceptance criteria covering every requirement. It reads the repository first and asks three to five questions that change the outcome, each with a suggested answer. `scripts/check-specification.mjs` fails on missing sections, incomplete criteria, uncovered requirements, untestable words, and placeholders.
- `decision-record-author` 1.0.0: writes an architecture decision record with checkable context, the options considered, the decision, and its consequences. It reads the repository's existing records first and suggests the number, title, and status before writing, and supersedes rather than edits an accepted record. `scripts/check-decision-record.mjs` checks the title, status, sections, placeholders, numbering, and supersede links, and runs on this repository's own records in pre-commit.
- A fifth skill, `skill-correction` 1.0.0: it turns a correction to a
  skill's behaviour into a failing eval case and the smallest fix. It reads
  the skill, its evals, and the evidence; classifies the root cause
  (selection, a missing or buried instruction, ambiguity, the harness, or
  model capability) with `root-causes.md`; writes a minimal fixture and
  contract that fail on the observed behaviour; proposes the smallest
  change; and re-runs the skill's cases. It writes nothing before the
  correction, case, and fix are confirmed.
- Repository checks on every commit and in CI: markdownlint for Markdown,
  shellcheck for shell scripts, zizmor for workflow security, and gitleaks
  for secrets. CI also scans the full history. Reviewed false positives
  are listed by fingerprint in `.gitleaksignore`.
- `scripts/check-versions.mjs`: a changed skill must raise its version and
  update the changelog, versions may not decrease, each skill's docs page
  states its version, and the newest changelog release is the plugin
  version.
- `scripts/release.mjs` publishes the release for the plugin version, with
  notes from `.github/release-notes/` or the changelog. It skips a version
  already released.
- Dependabot proposes GitHub Actions updates after a seven-day cooldown.
- `main` is protected against deletion and force-pushes, and `v*` release
  tags against deletion and moving. The rules live in `.github/rulesets/`
  and `scripts/rulesets.sh` applies them.
- A size budget for every `SKILL.md`: at most 500 lines and about 5,000
  tokens, as the Agent Skills spec recommends, and every guide in a skill
  must be linked from its `SKILL.md`.
- Decision records in `docs/decisions/` for the eval design, the local
  model in CI, pinning, releases, skill names, and protecting `main`.
- Behaviour evals (`make skill-agent-evals`) run an assistant with tools in
  a fixture repository and grade what it does: which skill loads, which
  files it reads, which commands it runs, and whether it writes before
  confirmation. Each case is an assistant-neutral contract in the skill's
  `evals/agent-evals.json`. Adapters: `claude-code`, and `openai`, a
  built-in agent for llama.cpp, Ollama, or any OpenAI-compatible server.
  Recorded transcripts are graded in the test suite with no model, and
  each contract clause is broken in turn to show it is enforced. Every
  skill gets a patch release for its new cases.
- Hard rules, enforced outside the model: a [Make a skill's rules
  hard](https://gautampachnanda101.github.io/agent-skills/hard-rules/)
  page gives each skill's important rules with the assistant settings and
  checks that enforce them. `documentation-author` 2.2.0 ships
  `scripts/check-page.mjs`, which fails on placeholder notes, vague link
  text, and bare URLs, and runs in this repository's pre-commit hooks.
  Behaviour cases can declare host rules with `ask`; with an ask rule for
  `catalog-info.yaml`, Claude Haiku 5.5 tried to write it in three of three
  runs and was stopped every time. Decision record 0009.
- Three real corrections, worked through with `skill-correction`:
  - `documentation-author` 2.1.0 delivers no `TODO`, `FIXME`, or editor's
    notes: unknowns go in the report, and an unconfirmed link or fact is
    left out. It left a `TODO` comment in three of six rewrites; after the
    fix, three of three passed. Both of its reply cases now fail on `TODO`.
  - `peer-code-review` 1.3.2: the answer key now accepts duplicated logic
    described as "exists in both", which a correct review was failed for.
    The skill itself was unchanged.
  - The confirmation-gate behaviour cases (`backstage-catalog-builder`
    owner evidence, `documentation-author` suggest first) now allow the
    write and require that nothing changes. Telling the assistant it could
    not write had hidden whether the skill waits for confirmation. Opus
    passes both, three of three; Claude Haiku 5.5 wrote `catalog-info.yaml`
    before asking in three of three runs, with or without the rule repeated
    in the writing step, so the skill was left unchanged.
  - `skill-correction` 1.0.1 adds these as examples in `root-causes.md`.
- `backstage-catalog-builder` 1.2.3: `make skill-llm-verify` clears the
  previous run's model outputs when it starts, including file names older
  versions used, so every output in `.llm-cache/` is from the latest run.
- `backstage-catalog-builder` 1.2.2: its description now says it checks
  and validates existing descriptors. In the behaviour evals, Opus skipped
  the skill for "check this catalog-info.yaml" in two of three runs.
- The built-in agent offers a `use_skill` tool, as hosts with a skill tool
  do, and leaves sampling to the server's defaults.
- Ownership is checked: every skill has its own `.github/CODEOWNERS` line,
  a `metadata.author`, and a row in the *Levels and owners* table naming
  the same owner. The table gives each skill's level and who checks its
  output.
- Recordings store the skill version they were made with, and `make status`
  lists any that are older than their skill. Changing a recording needs no
  version bump.

### Changed (repository)

- `backstage-catalog-builder` 1.2.0 fits the size budget (about 6,400
  tokens before, 4,700 after). Detail moved, unchanged, into guides:
  `discover-sources.md` (tools and repository enumeration),
  `verify-and-report.md` (validation passes and reporting), the scope
  confirmations in `scope-and-modeling.md`, and API registration in
  `configuration-delivery.md`. `SKILL.md` keeps a summary and a link.
- This repository's catalog entity is owned by
  `user:default/gautampachnanda101`, with lifecycle `production`; it was
  the test placeholder `group:default/catalog-test` and `experimental`.

### Fixed

- The production `ask` rules missed commands with options before the
  subcommand, such as `terraform -chdir=infra apply`. Make a skill's rules
  hard now lists each command in both forms, `Bash(terraform apply *)` and
  `Bash(terraform * apply *)`, and the eval adapters hold both, including
  inside compound commands.
- Every bundled checker exited 0 without checking anything when run
  through a symlink or from a folder whose path holds a space, so a broken
  file passed. They now compare real paths, and a test runs each one that
  way: `change-plan-author` 1.0.2, `ci-workflow-review` 1.0.3,
  `decision-record-author` 1.0.2, `documentation-author` 2.3.2,
  `release-notes-author` 1.0.2, `security-review` 1.1.2,
  `specification-author` 1.0.3, `specification-review` 1.0.4,
  `test-plan-author` 1.0.3.
- The review graders of `security-review`, `ci-workflow-review`, and
  `specification-review` 1.0.3 accept numbered headings such as
  `## 1. Verdict`.
- Behaviour evals counted any failed tool call whose output mentioned
  "permission" as a denial. Denials are now read only from Claude Code's
  own refusal wording.
- `documentation-author` 2.2.3: `check-page.mjs` skips HTML `<pre>` blocks
  as it skips Markdown code fences; a URL in a terminal snippet was
  reported as a bare URL.
- The docs site matches the theme of the Homebrew Tap site again, with its
  search, light and dark toggle, fonts, and colours, both in `mkdocs serve`
  and on GitHub Pages. Version 1.2.0 had dropped the `palette-restore`
  plugin from `mkdocs.yml`, most likely because a plugin must be installed
  wherever the site is built, including Backstage's TechDocs builder. The
  plugin is now a hook, `docs/hooks/theme.py`, which needs no install, and
  `mkdocs.yml` also lists search and `docs/stylesheets/extra.css`.
- Lint findings: a code fence without blank lines in
  `backstage-catalog-builder`, bare example URLs in the usage
  guide, and shell warnings in `backstage-node.sh` and
  `skill-llm-verify.sh`. `backstage-node.sh` now passes `--no-use` to nvm in
  a way POSIX `sh` supports.
- Every GitHub Action and pre-commit hook is pinned to a commit. Checkouts
  no longer keep the token in `.git/config`, and only the Pages deploy job
  can write to Pages.
- `make skill-evals` no longer reports success when nothing ran: an
  unmatched `--skill` or `--eval` now exits 1. A bad `--runs` value, an
  unknown skill, an unknown `--grade` case, or a missing reply file exits 2
  with a message instead of a crash. Two input files with the same name are
  refused, because the prompt labels files by name.
- CI pins the Claude Code CLI used to validate the plugin manifest, and the
  local-model cache key now follows the pins in `skill-llm-verify.sh`, so a
  changed pin no longer reuses a stale cache.

## [1.2.0] - 2026-11-25

### Added

- Every skill reads the repository before it asks, then sends one batch of
  suggestions, each with its evidence, for the user to accept or correct.
  `backstage-catalog-builder` 1.1.0 adds `suggest-from-evidence.md`: owner
  signals ranked by strength (descriptors, `CODEOWNERS`, catalog groups,
  maintainers, the account, committers), placeholder owners such as
  `group:default/catalog-test` flagged for replacement, and a single
  confirmation message. `doc-author` 1.2.0 suggests the need, audience, and
  placement; `documentation-review` 1.4.0 states the inferred audience and
  suggests owners for unowned pages; `peer-code-review` 1.3.0 suggests the
  diff and base branch.
- `make skill-evals` grades every skill against its evals with any model
  command (`SKILL_EVAL_CMD`). Answer keys are never sent to the model.
- Real eval inputs for the review skills: a pull-request diff with eight
  planted defects and a clean companion, and two documentation pages with ten
  planted defects and two clean companions. The v1.1.2 fixtures showed only
  part of the change and put the answer key in the model's input, so their
  published recall figures did not measure the skills.
- `make skill-llm-verify` checks SHA-256 digests for the pinned llama.cpp
  archives and model, and the model is pinned to a revision. CI runs it on
  Linux x64 and arm64, and macOS arm64 and Intel.

### Changed

- The review skills name their report headings and table columns, agree the
  verdict with the findings, and point to their graders.
- Eval results with Claude Opus 5.5, three runs per case: 22 of 24 runs
  pass with the skills, and 2 of 8 without them. Details are under
  [Verification](https://gautampachnanda101.github.io/agent-skills/verification/#run-the-skill-evals).

### Added (unreleased 1.1.3 work, shipped in 1.2.0)

- `doc-author` ships `evals/evals.json` alongside its sibling skills:
  two prompt scenarios — authoring a missing how-to from described evidence
  and rewriting a narrative page into a reference form — with assertions
  covering the user-need opener, Diátaxis form discipline, expected-outcome
  steps, deliberate requirement wording, findability by an error string,
  and evidence-only content.

### Fixed

- `backstage-catalog-builder` 1.0.4: `make skill-llm-verify` now keeps the
  llama.cpp archive's own layout under `.llm-cache/tool/`, so `llama-server`
  finds its shared libraries whether a build ships them beside the binary
  (official releases) or in a sibling `lib/`. A cached binary that cannot run
  triggers a fresh download, and a failed download no longer destroys the
  existing cache. Regression tests cover both layouts and the fallback.
- `LLAMA_CPP_URL`, `LLAMA_BUILD`, and `LLM_MODEL_URL` are no longer ignored
  when a cache exists: each download records its source URL, and a different
  URL triggers a fresh download. An interrupted model download no longer
  leaves a partial file in use, and with-skill runs are no longer logged as
  `(baseline)`.
- `peer-code-review` 1.2.1 and `documentation-review` 1.3.2: the report
  graders read the Severity and Location/Evidence columns instead of matching
  words anywhere in a row. They now reject unknown severities, rows without
  evidence, and any finding listed before a more severe one, and the code
  grader rejects verdicts that contradict the findings. Full Git SHAs and
  wording inside quoted code no longer fail a report, possible secrets are
  reported by line and never echoed, `--json` prints only JSON, and running
  without arguments prints usage.
- The bundled checkers are documented as needing Node.js 20+; the skill said
  24+ and the site said 18+.

### Changed (unreleased 1.1.3 work, shipped in 1.2.0)

- Documentation review fixes: CI claims match the workflow, the contributor
  checklists list every place to update, all four skills have usage prompts,
  the graders are documented, and the local Backstage guide has its own page.

## [1.1.2] - 2026-11-25

### Added

- `peer-code-review` and `documentation-review` ship report graders
  (`scripts/check-review-report.mjs`), planted-defect fixtures, expected
  reports, tests, and `evals/evals.json`.

## [1.1.1] - 2026-11-25

### Changed

- Humanised and research-accuracy pass over both review skills: each named
  study now states what it found and the practical takeaway (Cohen's
  attention-decay data, Bacchelli & Bird's review-comment findings,
  Weinberg's egoless culture, Nielsen's 79%-scan result, Pirolli & Card's
  foraging model), with short sentences and plain words throughout — no
  rules were removed; `doc-author` 1.1.1, `documentation-review` 1.3.1,
  `peer-code-review` 1.2.0.
- Completed the doc-architect draft integration with its remaining three
  rules, found by a rule-by-rule audit: the three-part page order (steps or
  parameters directly after the summary, deep context and edge cases last),
  code examples adjacent to the definitions they illustrate, and error
  strings permitted to headline troubleshooting/reference sections.

## [1.1.0] - 2026-11-25

### Added

- Information-foraging and scannability discipline across the documentation
  skills, grounded in Pirolli & Card's foraging research as applied by Tom
  Johnson and Nielsen's scanning studies:
  - `doc-author` 1.1.0 — outcome-first openers (inverted pyramid), verb-phrase
    guide headings, expected-outcome or verification signal after every
    procedural step, unambiguous unique headings for deep links, deliberate
    ordered/bulleted list choice, and search-alias coverage using the
    audience's own words and error strings (in prose, or a grep-able
    terminal alias block with honest framing about search-engine
    invisibility).
  - `documentation-review` 1.3.0 — the three-second outcome test on task
    pages, duplicate-heading (ambiguous anchor) findings, frontloaded-guide
    heading checks, and synonym/error-string findability review.
- Integration note: this incorporates the community-proposed `doc-architect`
  draft rather than shipping it as a fifth skill — its quadrant-isolation,
  verified-steps, and executability gates already existed in `doc-author`
  and `documentation-review`, so only the novel foraging and scannability
  rules were adopted, with corrected attribution and fixed examples.

## [1.0.9] - 2026-11-25

### Added

- A fourth skill, `doc-author` 1.0.0: authors new documentation and rewrites
  existing pages with the user-need-first flow, Diátaxis typing, GOV.UK
  plain-English and requirement-wording rules, and a built-in lint-and-verify
  pass (`markdownlint`, `vale`, link checkers, or the TechDocs checker);
  ships a `style-rules.md` self-validator. Registered in the site navigation,
  plugin discovery (no manifest edit needed with the `skills/` layout), and
  the inventory tables.
- Linting and code-quality passes in both review skills:
  `peer-code-review` 1.2.0 runs configured linters/type-checkers before the
  human pass, flags new lint suppressions, coverage drops, and loosened type
  discipline, and reports unavailable tooling as unevaluated;
  `documentation-review` 1.2.0 adds the same discipline for documentation —
  `markdownlint`, `vale`, link checkers, and the TechDocs checker in a
  fix-and-verify loop.
- `make status`: compares every installed skill copy against the checked-out
  source by `SKILL.md` `metadata.version`, per destination, so users can see
  drift before running `make update`.

### Changed

- Site parity work for the homebrew-tap theme match: the
  `palette-restore` plugin now also normalizes the theme features to the
  same list as the homebrew-tap site, removing the `content.action.edit`
  pencil button and `navigation.footer` page links that
  `mkdocs-techdocs-core` appends unconditionally; the `edit_uri` mapping
  was dropped for the same reason. One difference remains by design: the
  Material version is pinned by `mkdocs-techdocs-core` to 9.7.7 (the other
  site runs 9.6.23), so asset hashes differ while colors, fonts, toggles,
  and features match.

## [1.0.8] - 2026-11-25

### Added

- A **Skills section** on the documentation site with one page per skill
  (overview plus backstage-catalog-builder, peer-code-review,
  documentation-review), mirroring the homebrew-tap site's per-item pages
  and exposing every skill in the navigation.

### Changed

- The documentation site theme now matches
  [gautampachnanda101/homebrew-tap](https://gautampachnanda101.github.io/homebrew-tap/):
  Material for MkDocs with indigo primary/accent, automatic light/dark
  toggles, Space Grotesk and IBM Plex Mono fonts, navigation tabs, and code
  copy buttons — while keeping the `techdocs-core` plugin so the site stays
  renderable as Backstage TechDocs. Because `mkdocs-techdocs-core` resets
  the theme palette unconditionally, a small local `palette-restore` plugin
  (installed through `docs/requirements.txt`) re-applies the palette after
  it.

## [1.0.7] - 2026-11-25

### Changed

- The local Backstage test-instance fixtures (`catalog-info.yaml`,
  `entities.yaml`, `org.yaml`, `github-discovery.yaml`) moved from the
  repository root into the skill they serve:
  `skills/backstage-catalog-builder/tests/fixtures/backstage-instance/`.
  The repository root now holds infrastructure only; `make backstage*`
  targets, the discovery-config generator, their tests, and the docs all
  resolve the new location.

## [1.0.6] - 2026-11-25

### Changed

- Skill directories moved under `skills/` (matching the layout of the
  ecosystem's reference repository). `skills/` is the Claude plugin's default
  skill directory, so new skills now ship through the plugin with no manifest
  edit; the installer, conformance tests, pre-commit harness, Make targets,
  CI, and documentation all resolve the new layout.

## [1.0.5] - 2026-11-25

### Added

- GOV.UK grounding where it applies, from the UK Government Digital Service
  content and accessibility guidance (WCAG 2.2 AA):
  - `documentation-review` 1.1.0: user-needs-first review framing, plain
    English as a mandatory rule with GOV.UK's research rationale, deliberate
    requirement wording (`must`/`need`/`can`), and a full accessibility
    checklist — link text, heading hierarchy, colour-independent meaning,
    contrast, alt text, tables, and open formats over PDFs.
  - `peer-code-review` 1.1.0: a UI-accessibility checklist section for
    changes that touch user-facing interfaces or generated pages (keyboard,
    semantics, labels, contrast), skipped as `n/a` otherwise.
- `backstage-catalog-builder` is unchanged: catalog modeling is a different
  evidence domain, and its generated sites are already shape-validated by
  the TechDocs checker.

## [1.0.4] - 2026-11-25

### Changed

- Skills are fully self-contained: the backstage skill's test suites,
  fixtures, and the llama.cpp eval harness moved inside
  `backstage-catalog-builder/` (`tests/`, `scripts/`), so the folder travels
  with everything it needs. Repository-root directories now hold only
  cross-skill contracts: spec and plugin-manifest conformance tests, the
  installer, Make targets, CI, the docs site, and `.claude-plugin/`.
- `docs/contributing.md` documents the repeatable per-skill template with
  the size and load-trigger rules from agentskills.io best practices.

## [1.0.3] - 2026-11-25

### Added

- Two new skills, both at version 1.0.0 and packaged in the plugin:
  - `peer-code-review`: evidence-based code review grounded in Google's
    eng-practices review guide, Fagan inspections, Karl Wiegers, Gerald
    Weinberg, Steve McConnell, and the peer-review research of Cohen and
    Bacchelli & Bird; paced small passes, four checklists, severity-tagged
    findings with file:line evidence, and a structured verdict.
  - `documentation-review`: documentation reviews grounded in the Diátaxis
    framework plus the Google Developers and Microsoft Writing style guides;
    page-type classification first, verified commands/links, style findings,
    and freshness evidence from commit history.
- The repository now holds three independent skills; the installer, spec
  conformance tests, and plugin manifest pick all three up automatically.

## [1.0.2] - 2026-11-25

### Added

- Eval-driven verification following
  [agentskills.io/skill-creation/evaluating-skills](https://agentskills.io/skill-creation/evaluating-skills):
  test prompts and assertions live in the skill-local
  `backstage-catalog-builder/evals/evals.json`, and `make skill-llm-verify`
  replays every scenario without the skill as a baseline, aggregating pass
  rates, tokens, and durations into `.llm-cache/benchmark.json`. The current
  benchmark shows a 100-percentage-point pass-rate delta for the skill at a
  few thousand tokens per run.

## [1.0.1] - 2026-11-25

### Added

- Claude plugin distribution: `.claude-plugin/plugin.json` and
  `.claude-plugin/marketplace.json` make the repository its own marketplace,
  so anyone can install with
  `claude plugin marketplace add gautampachnanda101/agent-skills` followed by
  `claude plugin install agent-skills@gautampachnanda101-agent-skills`.
- A `plugin-manifest` CI job that runs `claude plugin validate --strict .`
  with the current Claude Code CLI, plus hermetic manifest tests in the
  repository suite.

## [1.0.0] - 2026-11-25

First tagged release of `backstage-catalog-builder`.

### Added

- Organization, user-account, repository, and selected-path scans that produce
  evidence-based open-source Backstage catalog entities, descriptor files, and
  persistent configuration bundles.
- Gathering of existing configuration sources: descriptor/app-config paths or
  repositories, or a running Backstage catalog API endpoint with a token held
  securely (environment-variable name, credential file, or host secret
  mechanism — never the value).
- Zero-dependency `check-descriptors.mjs` and `check-techdocs.mjs` structural
  checkers with `--json` output, enforcing documented default name rules
  (63-character caps, single separators, npm-scope rejection) and TechDocs
  MkDocs site shape, including monorepo `!include` layouts.
- Guides for configuration delivery, MCP-assisted catalog work, generic
  plugin discovery and integration, scope/evidence modeling, and TechDocs
  MkDocs generation.
- MkDocs documentation site (deployed to GitHub Pages), Make targets for
  installation and update (`make install`, `make update`), a local Backstage
  test instance (`make backstage`), and a local-model end-to-end verification
  (`make skill-llm-verify`).
