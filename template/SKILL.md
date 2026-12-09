---
name: skill-name
description: Do the specialized task - state the trigger, expected outcome, and key boundary. Use when the user asks for this task or describes this situation. Not for a nearby task; use sibling-skill-name for that.
license: Apache-2.0
compatibility: List real host, tool, runtime, or repository requirements. Remove this field if it is not needed.
metadata:
  author: gautampachnanda101
  version: "1.0.0"
---

# Skill title

## Concrete example

**Prompt:** Add a prompt that a real user could say without naming this skill.

**Expected result:** Describe observable files, checks, output, or boundaries.
Point to the eval or transcript that proves the behavior.

## Gotchas

- Add only concrete failure cases learned from real tasks or evals.
- State the evidence and observable result; do not add generic advice already
  known to an assistant.
- Keep this section at activation scope; move rare exceptions to a linked
  reference file and tell the skill when to load it.

Define the outcome and the evidence standard in two or three sentences.
Work from the repository and supplied evidence; do not invent missing
requirements or substitute for a required user decision.

## Read before acting

1. Read the request and the relevant repository files.
2. Load only the supporting guides or scripts this step needs.
3. Identify ambiguity or missing evidence and stop for one focused question.

## Execute the workflow

Describe the smallest complete workflow, ordered by the observable outcomes
the host must verify. Keep the entry point under 500 lines and move detail
into linked guides.

## Resource loading

Add supporting files only when they reduce the main skill's context cost. In this
section, name each resource and the exact condition that makes it load. Do not
link a resource until that file exists.

## Report

Report **Outcome**, **Evidence**, **Checks**, **Remaining risk**, and **Next**.
