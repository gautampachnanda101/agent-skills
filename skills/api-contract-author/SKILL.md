---
name: api-contract-author
description: Define an API contract in an existing API format such as OpenAPI or AsyncAPI, including an OpenAPI schema, from approved requirements. Capture operations, inputs, outputs, errors, authentication, versioning, pagination, idempotency, and examples; compare the contract with the implementation; never invent a protocol or endpoint without evidence. Use when asked to design an API contract, write an OpenAPI or AsyncAPI schema, or compare an API spec with code. Not for data persistence modeling or infrastructure generation.
license: Apache-2.0
compatibility: Host assistant with file-read and file-write tools. Stop before writing if the format or source contract is unknown.
metadata:
  author: gautampachnanda101
  version: "1.0.4"
---

# API contract author

## Gotchas

- An implementation-shaped guess is not a contract: missing protocol details
  remain unknown until approved requirements or evidence fills them.
- Do not convert an existing API without preserving its format and conventions.
- Separate contract-breaking changes from migration advice; never change the
  implementation or apply the migration as part of authoring.
- If the approved requirement names authentication or authorization, the
  contract must include explicit `Authentication` and `Authorization`
  sections. When it names a status code or error condition, include the exact
  status and response behavior rather than paraphrasing it.

Author a checkable API contract that implementations and tests can follow.

## Read first

1. Identify the existing API format and repository conventions.
2. Read the requirement, routes, handlers, schemas, and existing tests.
3. Do not infer a breaking change. List ambiguity as a question instead.

## Write

For REST contracts, use this output structure when the requirement provides
authentication or authorization:

- `Authentication`: state the mechanism and unknowns; do not invent a scheme.
- `Authorization`: name the role, scope, claim, or policy and deny behavior.
- `Operations`: method, path, parameters, body, and response status.
- `Errors`: exact status codes, stable error shape, and retry behavior.

Use the existing format. Include only evidence-backed operations and fields:

- authentication and authorization requirements;
- request parameters, bodies, headers, and validation;
- success bodies, status codes, and content types;
- error status, stable error shape, and retry behavior;
- pagination, filtering, idempotency, versioning, and deprecation;
- examples for success and failure;
- references to the repository files that establish each behavior.

## Confirm

Before writing, propose the format and the contract location. End with:

- what is specified and what is unknown;
- breaking changes and migration needs;
- the test and implementation files that should follow the contract.

Never edit an implementation or apply a migration.
