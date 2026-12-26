---
name: scheduled
rounds: 1
---

# scheduled (loop)

A read-only check on a timer, run with `node scripts/run-scheduled-check.mjs
<check>`. It reports once per run. It finds a blocking issue, opens a request
and does nothing else. Any scheduler can call that one command: a CI
schedule, cron, an operating system timer, an assistant's scheduler or a
person.
