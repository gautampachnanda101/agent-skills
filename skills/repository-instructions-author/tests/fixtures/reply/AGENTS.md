# Orders service instructions

## Scope

These rules apply to the repository. Keep the service behavior and public module
exports stable unless a requested change requires otherwise.

## Commands

The following exact commands are defined in `package.json` and CI:

```sh
npm ci
npm test
npm run lint
npm run build
```

## Conventions

- Follow `src/orders/service.js` for module and validation style.
- Follow `test/service.test.js` for Node test naming and error assertions.
- Update the smallest focused test with behavior changes.

## Boundaries

- Do not edit `dist/` by hand; regenerate it through `npm run build`.
- Do not change production behavior outside the requested scope.

## Sensitive data

Never commit secrets, credentials, tokens, personal data, or customer content.
Use redacted values in tests and fixtures.

## Verification

- Before handoff, run `npm test`, `npm run lint`, and `npm run build`.
- Report unavailable commands or prerequisite failures; do not claim they passed.
