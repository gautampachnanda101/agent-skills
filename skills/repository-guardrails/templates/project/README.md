# Project guardrail templates

These files are copied only after a repository-specific preview and
confirmation. Merge them; do not overwrite existing policy or workflow files.

Replace every `{{...}}` placeholder before saving:

- `AGENT_SKILLS_VERSION`: the exact release tag being consumed
- Review the pinned `actions/checkout` and `actions/setup-node` SHAs against
  the target repository's policy before use.
- `SPEC_PATH`, `PLAN_PATH`, `TEST_PLAN_PATH`: the current traceability artifacts

The workflow pins no action until the installer fills those values. The
pre-commit config is a merge fragment; retain the repository's existing hooks.
The PR template and AI-use policy should be reviewed by the repository owner.
