# Run a scheduled check from an assistant's scheduler

Use this with any assistant that can run a task on a timer. It does not
depend on one assistant's syntax.

## The task to schedule

> From the repository root, run `node scripts/run-scheduled-check.mjs dependency-review`.
> Do not change any file other than the report it writes. If it exits with
> 1, open a request that quotes the report in `harness/reports/dependency-review.md`
> and do nothing else. If it exits with 2, say that the check could not run
> and why. Never merge, deploy or edit other files.

## Notes

- Give the assistant read access to the repository and permission to run only
  that command and to write only under `harness/reports/`.
- A recipe written for one assistant's own scheduler is a separate adapter,
  added after someone has run it there, and listed as unverified until then.
