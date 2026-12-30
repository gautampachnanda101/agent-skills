# ADR001: Use Elasticsearch for product search

- Status: accepted
- Date: 2026-03-02

## Context

Product search needs typo tolerance and faceting over 400,000 products.

## Decision

Run a self-managed Elasticsearch 8 cluster with three nodes.

## Consequences

The team patches and upgrades the cluster itself.
