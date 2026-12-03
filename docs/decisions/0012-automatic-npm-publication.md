# 0012. Publish npm version increases after successful verification

- **Status:** Accepted
- **Decided:** 2026-12-03

## Context

Manual npm publication adds a separate release task after a reviewed version
bump. The user chose automatic publication after a package-version increase
is merged into `main` and verification passes.

## Decision

Retain the versioned distribution from
[decision 0011](0011-versioned-npm-distribution.md), but replace its manual npm
publication approval with the reviewed merge of a stable package-version
increase. The manual GitHub release process in
[decision 0005](0005-a-person-publishes-releases.md) remains unchanged.

The npm publishing job depends on every existing Verify job, including the
four-platform model matrix. It runs only for pushes to `main`, checks out the
verified SHA, compares package versions against the previous push commit,
and publishes only increases. No version change skips publication.
Package setup must merge before the first release bump.

Use npm trusted publishing, job-scoped OIDC permission, and provenance.
Do not store an npm token. Inspect the package with a dry run and disable
lifecycle scripts. Authentication, validation, duplicate-version, and network
failures remain visible; never fall back to another authentication method.

## Consequences

After npm-side setup, the merge is the npm release approval. A version bump
can become public without a second prompt, and published versions cannot be
reused. Review the packed contents and changelog in the release PR.

A maintainer must own the npm scope and configure its trusted publisher.
If npm requires a bootstrap publication before trust can be configured, that
first publication is a separate maintainer action. These external prerequisites
and live publication remain unverified until configured.

GitHub releases and tags are not created by this job. Workflow completion
depends on npm availability; a successful Verify check does not by itself
prove that npm publication succeeded.
