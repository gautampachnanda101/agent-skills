# Agent instructions
## Scope
Go module at this root.
## Commands
```sh
go test ./...
go build ./...
```
## Conventions
Use the standard library's table-test style in existing tests.
## Boundaries
Do not commit generated binaries.
## Sensitive data
Never commit credentials, personal data, or customer content.
## Verification
Run `go test ./...` and `go build ./...`.
