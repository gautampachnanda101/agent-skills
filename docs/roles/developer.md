# Developer

Build the change in steps a reviewer can follow, and review others' changes.

## Skills

| Skill | Reads | Produces |
| --- | --- | --- |
| [change-plan-author](../skills/change-plan-author.md) | A specification or request, and the code | Ordered, reviewable steps with files, checks, and sizes |
| [change-implementer](../skills/change-implementer.md) | One confirmed plan step and its reference example | A failing test, the smallest passing change, and one commit with a Plan-Step trailer |
| [test-plan-author](../skills/test-plan-author.md) | The acceptance criteria | A test plan, and failing tests first when asked |
| [peer-code-review](../skills/peer-code-review.md) | A diff, commit, or pull request | A verdict and findings with file and line evidence |
| [documentation-author](../skills/documentation-author.md) | The change and its users | Pages that pass the bundled page check |
| [accessibility-review](../skills/accessibility-review.md) | UI and document source, a browser, or a user flow | Prioritized accessibility findings |

## What you approve

Each step's merge, after review.

## Where the skills connect

`change-plan-author` names the check for each step, and `test-plan-author` can write those tests before the code. `change-implementer` builds one step at a time from the plan, and its checkers confirm the change stayed inside the step and that every criterion links to a task and a test.

Portable persona: [developer](../personas/developer.json). Example prompt:
`Act as the developer persona: implement the next approved plan step test first and stop before merge.`
