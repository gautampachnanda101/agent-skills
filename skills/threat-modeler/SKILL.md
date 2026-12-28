---
name: threat-modeler
description: Produce a design-level threat model for an approved architecture, feature, or data flow. Identify assets, trust boundaries, entry points, attacker capabilities, abuse cases, controls, residual risk, and verification tests. Use STRIDE or a repository-selected method consistently. Use for design and architecture threat analysis, not code-diff security review or pull request security review.
license: Apache-2.0
compatibility: Host assistant with file-read tools and optional write tools.
metadata:
  author: gautampachnanda101
  version: "1.0.6"
---

# Threat modeler

## Gotchas

- A control that is not evidenced in the design or repository is a proposed
  control, not an existing mitigation.
- STRIDE categories do not replace business, privacy, or recovery impact;
  report residual risk where evidence ends.
- Do not present an assumed threat actor or trust boundary as a fact; distinguish
  it from a modeled assumption.
- The output must explicitly name every **Asset**, **Trust boundary**,
  **Residual risk**, and verification test. Never omit trust boundaries or
  residual risk even when the design is simple.

Assess a design before implementation. Do not replace the implementation diff review.

## Establish scope

Read architecture diagrams, specifications, APIs, data models, deployment files,
identity boundaries, and external dependencies. Mark missing evidence rather than
guessing.

## Build the model

- inventory assets and sensitivity;
- list users and attacker capabilities;
- draw trust boundaries and data flows;
- name entry points and external services;
- apply one consistent threat taxonomy;
- state the affected asset and precondition for each threat;
- separate existing controls from proposed controls;
- rate exploitability and impact with the repository's scale;
- map each threat to a test or scanner;
- record residual risk and who approves it.

## Output

Produce a threat table, a concise risk summary, and open questions. A person
must approve scope, ratings, and residual risk. Never claim a system is secure
because no tool finding exists.

In the final reply, include the exact headings **Asset**, **Trust boundary**,
and **Residual risk** even when the design has little detail. Summarize the
modeled assets, boundaries, and residual risk before open questions.
