# Decisions

Each record states one lasting decision about this repository: what was
decided, why, and what it costs. Read them before changing the practice they
describe. Add a record when a choice would otherwise live only in a commit
message, and copy [the template](template.md).

| Record | Decision | Status |
| --- | --- | --- |
| [0001](0001-record-decisions.md) | Record lasting decisions in this folder | Accepted |
| [0002](0002-grade-skill-replies-with-answer-keys.md) | Grade skill replies against answer keys the model never sees | Accepted |
| [0003](0003-small-local-model-in-ci.md) | Run a small local model in CI; run capable-model evals locally | Accepted |
| [0004](0004-pin-everything-by-digest-or-commit.md) | Pin downloads by SHA-256 and actions and hooks by commit | Accepted |
| [0005](0005-a-person-publishes-releases.md) | A person publishes each release; CI does not | Accepted |
| [0006](0006-skill-names.md) | Name skills in full words, with a shared prefix per family | Accepted |
| [0007](0007-protect-main-without-requiring-pull-requests.md) | Protect `main` from rewrites without requiring pull requests | Accepted |
| [0008](0008-contract-based-behaviour-evals.md) | Contract-based behaviour evals, with no model in CI | Accepted |
| [0009](0009-enforce-rules-outside-the-model.md) | Enforce a rule that matters outside the model | Accepted |
| [0010](0010-production-changes-go-through-reviewed-code.md) | Production changes go through reviewed code, with a person in the loop | Accepted |
| [0011](0011-versioned-npm-distribution.md) | Deliver install and update wizards through a versioned npm package | Publication approval superseded by 0012 |
| [0012](0012-automatic-npm-publication.md) | Publish npm version increases after successful verification | Accepted |
| [0013](0013-enforceable-delivery-workflow.md) | Make the delivery workflow enforceable in any repository | Accepted |
| [0014](0014-portable-personas-and-workflows.md) | Define personas and workflows as portable files outside `skills/` | Accepted |
| [0015](0015-lifecycle-harness-loops-and-personas.md) | Cover the whole lifecycle with a harness, loops and more personas | Proposed |
