# ADR002: Rebuild the search index nightly

- Status: accepted
- Date: 2026-05-11

## Context

Catalogue changes reach search through a nightly export.

## Decision

Rebuild the whole index at 02:00 every night from the export.

## Consequences

Search can be up to 24 hours behind the catalogue.
