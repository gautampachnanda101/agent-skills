---
name: incident-triager
description: Triage an incident from supplied logs, alerts, timelines, and evidence. Separate facts from inference, establish scope and severity, identify likely causes and contradictory evidence, propose safe read-only checks, and prepare owner and escalation questions. Never execute a remediation or access production without a person-approved runbook.
license: Apache-2.0
compatibility: Host assistant with read-only repository and log access.
metadata:
  author: gautampachnanda101
  version: "1.0.3"
---

# Incident triager

## Gotchas

- Facts, hypotheses, and severity conclusions belong in separate fields;
  correlation is not causation.
- A missing log stream is not evidence of a healthy dependency. Mark the
  evidence gap and the remaining uncertainty.
- Never change production state or restart, migrate, rotate, or remediate
  unless a person-approved runbook and explicit authorization exist.
- The output must use explicit headings: **Confirmed facts**, **Inferences**,
  **Missing evidence**, **Scope and severity**, and **Safe read-only checks**.
  Do not put an inference under confirmed facts.

Help responders reason about an incident without taking production action.

## Separate evidence

Build one timeline with timestamps, source, and confidence. Mark:

- confirmed facts;
- inferences;
- missing evidence;
- conflicts between sources;
- the first observation and latest state;
- affected users, regions, services, and data.

## Triage

State scope and severity only from the evidence. Propose hypotheses with evidence
for and against. Rank by confidence and risk, not by a story's convenience.

## Safe next checks

Suggest read-only checks and the owner for each. Never run commands that can
change traffic, restart a service, edit data, rotate credentials, or deploy code.
Never access systems outside the approved evidence set.

## Handoff

End with current impact, unknowns, safe checks, an owner, and decisions that
need a responder. A person approves any remediation or runbook execution.
