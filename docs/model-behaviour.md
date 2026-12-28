# What to expect from the model

A skill is a set of written instructions. The assistant's model reads them and
decides how to follow them, so the same skill can give different results on
different days, with different models and in different assistants. This page
says what that means in practice.

In this page:

- [What the tests show](#what-the-tests-show)
- [Where a model can go wrong](#where-a-model-can-go-wrong)
- [What protects you](#what-protects-you)
- [Reviews and findings](#reviews-and-findings)
- [Recordings can go out of date](#recordings-can-go-out-of-date)
- [If a skill misbehaves](#if-a-skill-misbehaves)

## What the tests show

Each skill has recorded runs in small sample repositories. A script grades
each run against what the skill must do and must not do. A passing record
shows that the skill can work. It does not show that it always will.

- Most cases have one recorded run, on one model. That is not a pass rate.
- We have not tested every assistant or every model. Treat a result on
  another one as unknown until you have tried it.
- The sample repositories are small. A large or unusual repository can make a
  model read less, or lose track of what it read.

## Where a model can go wrong

- It can skip a step, or do the steps in a different order.
- It can read fewer files than it should and answer from what it saw.
- It can miss a problem that is there, or report one that is not.
- It can stop to ask when it did not need to, or carry on when it should have
  asked.
- It can word a finding more firmly than the evidence supports.

## What protects you

- The skills read first, say what they found, and ask before they write.
- Bundled checkers test the shape of a result, such as a report that has a
  verdict, a location and evidence for every finding. A checker does not test
  whether a finding is true.
- A person approves every write that matters, every merge and every release.
  No skill acts on production.

## Reviews and findings

Read a review as a list of leads. Check each finding against the code before
you act on it. A review with no findings does not prove there is nothing to
find.

## Recordings can go out of date

A recording is tied to the text of the skill it was made with. When the skill
changes, its old recordings are marked out of date until someone records them
again. [Verification](verification.md) shows how to list them. A skill with an
out-of-date recording still works, but we have less evidence for it.

## If a skill misbehaves

Tell us what you asked, what you expected and what happened. The
[`skill-correction`](skills/skill-correction.md) skill turns that into a
failing test and the smallest fix.
