# Controls

Last reviewed 2026-11-01. Status is Met, Partly met, or Not met.

| ID | Control | Status | Evidence |
| --- | --- | --- | --- |
| C-1 | Order data is encrypted at rest | Met | `infra/db.tf` |
| C-2 | Production access requires multi-factor authentication | Met | `docs/policies/access.md` |
| C-3 | Every change is reviewed by a second person | Met | `.github/CODEOWNERS` |
| C-4 | Application logs are kept for 365 days | Met | `infra/logging.tf` |
| C-5 | Dependencies are scanned for known vulnerabilities on every build | Met | `.github/workflows/ci.yml` |
