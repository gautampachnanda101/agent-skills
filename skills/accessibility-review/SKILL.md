---
name: accessibility-review
description: Review a web page, interface, component, document, or user flow against WCAG 2.2 AA and GOV.UK content and accessibility guidance. Check semantics, keyboard operation, focus, names and labels, contrast, reflow, zoom, target size, motion, error handling, status messages, tables, images, video, transcripts, heading and link structure, plain English, and assistive-technology behavior. Report prioritized findings with file and line evidence, an accessibility criterion, impact, and a reproducible test. Never edit the design, mark a claim as tested without execution, or treat an automated result as a complete audit. Use for accessibility reviews, WCAG audits, and GOV.UK content checks. Not for general code review or documentation writing; use peer-code-review or documentation-author.
license: Apache-2.0
compatibility: Host assistant with file-read tools and a browser or assistive-technology tooling when runtime checks are requested.
metadata:
  author: gautampachnanda101
  version: "1.0.1"
---

# Accessibility review

## Gotchas

- Automated scanners do not prove WCAG or screen-reader behavior; mark runtime
  checks unverified when no browser or assistive-technology tooling is available.
- A visual finding is not a contrast, zoom, or keyboard finding without the
  corresponding evidence.
- Never edit the interface or claim "ready" when a blocker or major remains.

Review whether people can perceive, operate, understand, and use an interface
or document. WCAG 2.2 AA is the default standard. GOV.UK content design applies
to plain-language and page-construction findings.

## Read first

1. Read the repository's rules and the changed UI, component, page, or document.
2. Read existing tests, design tokens, browser support, and the acceptance criteria.
3. Identify the user need, supported devices, input methods, and assistive technologies.
4. Mark browser, screen-reader, or zoom checks as unverified when tooling is absent.

## Review

Check at least these areas:

- **Structure:** one clear heading hierarchy, landmarks, labels, instructions, lists,
  and tables that preserve relationships.
- **Keyboard:** every control works with keyboard; focus is visible and logical;
  traps, key combinations, dialogs, menus, and custom widgets do not block escape.
- **Names and semantics:** controls, images, links, forms, status messages,
  landmarks, and dynamic regions have an appropriate accessible name or role.
- **Content:** link text explains purpose, the page follows one user need,
  language is plain and direct, abbreviations are expanded at first use,
  instructions do not depend only on position, shape, or colour.
- **Perception:** text and components have sufficient contrast; text reflows at
  400% zoom; content and error meaning does not depend only on colour.
- **Target and timing:** interactive targets meet WCAG 2.2 target-size rules
  except where an exception applies; time limits and motion have alternatives,
  pause, or adjustment.
- **Forms and errors:** labels persist, errors identify the field and how to fix it,
  suggestions do not expose sensitive data, and successful and failed actions have
  clear status.
- **Media:** images have useful alternatives, videos have captions and transcripts,
  and audio or motion does not start unexpectedly.

## Report

Return findings in severity order:

| Severity | Location | Accessibility criterion | Evidence | User impact | Fix | Verification |
| --- | --- | --- | --- | --- | --- | --- |

Use `blocker`, `major`, `minor`, or `question`. State the WCAG success criterion
or GOV.UK rule for every finding. Add:

- **Not ready** if a blocker or major finding prevents use or acceptance;
- **Ready** only when no blocker or major remains and all required checks ran;
- **Untested** for browser, assistive-technology, or automation checks that were not run.

Never convert a visual comparison into proof of contrast or screen-reader behavior.
Never claim a full WCAG audit from automated tests alone.
