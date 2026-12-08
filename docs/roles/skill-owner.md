# Skill owner

Keep the skills you own correct as people use them.

## Skills

- [repository-guardrails](../skills/repository-guardrails.md)
- [repository-instructions-author](../skills/repository-instructions-author.md)

| Skill | Reads | Produces |
| --- | --- | --- |
| [skill-correction](../skills/skill-correction.md) | A correction and its evidence | A failing eval case and the smallest fix, after confirmation |

## What you approve

Each correction's case and fix, and every change to an eval's checks.

## Where the skills connect

A correction from any role above becomes a case through `skill-correction`; [Verification](../verification.md) explains how the evals run.

Portable persona: [skill-owner](../personas/skill-owner.json). Example prompt:
`Act as the skill-owner persona: turn this correction into a failing eval and propose the smallest skill fix.`
