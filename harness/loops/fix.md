---
name: fix
rounds: 3
---

# fix (loop)

Fix until the check passes. Each round runs the failing check, makes the
smallest fix, and runs the check again. The loop stops at the round limit, or
earlier when the same failure repeats, and then asks a person.
