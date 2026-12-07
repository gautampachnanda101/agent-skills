# AI-use policy

## Allowed use

Use approved assistants to draft, explain, test, review, and refactor work in
repositories and systems the organisation authorises. A human owns and reviews
every accepted change.

## Never put in a prompt or external AI request

- Secrets, credentials, tokens, private keys, or security material
- Personal, customer, employee, health, financial, or regulated data
- Source code, documents, logs, screenshots, or designs not approved for that
  provider and purpose
- Production data used without approved redaction and a documented need

## Evidence and grounding

Factual answers must cite supplied or approved sources. Standards, RFCs, and
official API documents are cited by exact version and locator and checked
against the relevant implementation. Blogs and podcasts are leads only, not
factual support. Conflicts and missing evidence must be reported.

## Commands and environments

- Ask before edits, installs, imports, downloads, migrations, deployments,
  external requests, and any production or destructive command.
- Do not push, merge, release, migrate, deploy, or apply infrastructure from a
  review or Q&A role.
- Use isolated development or test environments and synthetic data.
- Do not claim a command, test, or check ran unless it actually ran.

## Review and acceptance

An AI-generated change must have a specification or stated acceptance criteria,
a plan step, failing-test evidence where the test does not yet exist, passing
verification, and a human review. Reviewers must be able to explain the intent,
inputs, outputs, security boundaries, and rollback.

## Incident and exception process

Stop and report suspected leakage, unapproved external access, an unexpected
production action, or fabricated verification. Follow the organisation's
security incident process. Exceptions require a named owner, scope, expiry,
and written risk acceptance.
