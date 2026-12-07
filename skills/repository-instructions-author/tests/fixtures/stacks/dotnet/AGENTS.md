# Agent instructions
## Scope
.NET SDK project.
## Commands
```sh
dotnet test
dotnet build
```
## Conventions
Use SDK project settings in `Orders.csproj`.
## Boundaries
Do not edit `bin/` or `obj/`.
## Sensitive data
Never commit credentials, personal data, or customer content.
## Verification
Run `dotnet test` and `dotnet build`.
