# Agent instructions
## Scope
Workspace root. Run package-local checks from a package when only one changes.
## Commands
```sh
npm test --workspaces
npm run build --workspaces
```
## Conventions
- `packages/api/` is the API reference package; follow its existing tests.
- Keep a workspace manifest and root lockfile in agreement.
## Boundaries
Do not publish a workspace during verification.
## Sensitive data
Never commit credentials, personal data, or customer content.
## Verification
Run `npm test --workspaces` and `npm run build --workspaces` from the root after the smallest package check.
