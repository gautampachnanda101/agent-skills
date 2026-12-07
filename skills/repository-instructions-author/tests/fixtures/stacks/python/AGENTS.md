# Agent instructions

## Scope
These instructions apply to this Python project.

## Commands
```sh
python -m pytest
ruff check .
```
## Conventions
- Use `pyproject.toml` as the source of tooling configuration.

## Boundaries
- Do not change generated lock data by hand.

## Sensitive data
Never commit credentials, personal data, or customer content.

## Verification
Run `python -m pytest` and `ruff check .` before handoff.
