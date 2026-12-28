# Verification

Check the skills four ways: the bundled checkers, a small local model that
applies `backstage-catalog-builder` end to end, reply evals, and behaviour
evals. CI runs the checkers and the local model in the `Verify` workflow,
and grades recorded behaviour runs; the reply and behaviour evals call a
model, so you run them yourself. To see descriptors in a running catalog, use a
[local Backstage](local-backstage.md), which CI does not run.

The commands using `make`, `scripts/`, or `skills/` on this page run from a
checkout of this repository. The npm and third-party installers provide
individual skills, including their bundled checkers; they do not include the
repository's Make targets or eval runner. See
[Installing the skills](installation.md#install-with-npx).

Passing checks and recordings show that a skill can work with the model that
was tested. They are not a guarantee for every model; see
[what to expect from the model](model-behaviour.md).

In this page:

- [Check descriptors and TechDocs](#check-descriptors-and-techdocs)
- [Run the local-model check](#run-the-local-model-check)
- [Run the skill evals](#run-the-skill-evals)
- [Run the behaviour evals](#run-the-behaviour-evals)
- [Check a review report](#check-a-review-report)

## Check descriptors and TechDocs

The two checkers also work from any installed skill copy, in `scripts/` beside
the `SKILL.md`. They have no dependencies and need Node.js 20 or later. CI runs
them on Node.js 24. For example, from a target repository where the skill is
installed in `.agents/skills/`, check its root descriptor:

```sh
node .agents/skills/backstage-catalog-builder/scripts/check-descriptors.mjs catalog-info.yaml
node .agents/skills/backstage-catalog-builder/scripts/check-techdocs.mjs catalog-info.yaml
```

Replace `.agents/skills/` with your chosen installation directory if needed.
To check this repository's own catalogs and fixtures, from its checkout:

```sh
make skill-smoke
node skills/backstage-catalog-builder/scripts/check-descriptors.mjs catalog-info.yaml
node skills/backstage-catalog-builder/scripts/check-techdocs.mjs catalog-info.yaml
```

Each command prints a summary that ends with the number of errors and
warnings.

| Checker | What it validates |
| --- | --- |
| Descriptor | Required fields per kind, unique `(kind, namespace, name)` identities, entity name syntax, Location targets, and `$text`/`$yaml` API placeholders |
| TechDocs | `backstage.io/techdocs-ref: dir:` targets, `site_name` matching the owning entity, the `techdocs-core` plugin, and every nav page and `!include` target |

Pass `--json` for a machine-readable report, or `--strict` to fail on warnings.
A `site_name` mismatch is a warning. The TechDocs checker records `url:` values
but does not resolve them.

Both checkers read lines and structure. They do not replace a YAML parser or
the catalog's `validate-entity`.

CI also runs the TechDocs checker on public repositories:

- a pinned Backstage checkout, for nested nav, quoted values, and plugin maps;
- the `mkdocs-monorepo-plugin` test fixtures, for a custom `docs_dir`, quoted
  `!include` values, and bare subnav pages.

The skill's
[output-examples tests](https://github.com/gautampachnanda101/agent-skills/blob/main/skills/backstage-catalog-builder/tests/output-examples.test.cjs)
cover generated layouts, with fixtures in
[tests/fixtures/techdocs](https://github.com/gautampachnanda101/agent-skills/tree/main/skills/backstage-catalog-builder/tests/fixtures/techdocs).

## Run the local-model check

Apply the real `SKILL.md` with a small model and validate what it writes:

```sh
make skill-llm-verify
```

The first run downloads a pinned llama.cpp build (about 20 MB) and a quantized
Qwen2.5-0.5B-Instruct model (about 490 MB) into the git-ignored `.llm-cache/`.
A successful run ends with
`PASS: the model applied the skill in every scenario.`

It runs two scenarios:

1. **Descriptor**: generate a catalog descriptor from source evidence. The
   output must pass `check-descriptors.mjs` with evidence-backed values.
2. **MkDocs**: generate a `mkdocs.yml` for an existing `docs/` tree with the
   TechDocs guide loaded. The file must pass both checkers.

The model is too small for annotation modeling and monorepo layouts, so the
checker tests cover those instead.

Behaviour evals are model-flexible. Use `AGENT` and `MODEL` to select Claude
Code or an OpenAI-compatible local runtime such as Ollama or llama-server:

```sh
make skill-agent-evals AGENT=claude-code MODEL=opus RUNS=3 RECORD=1
make skill-agent-evals AGENT=openai MODEL=qwen3.5:4b \
  BASE_URL=http://127.0.0.1:11434/v1 RUNS=3 RECORD=1
```

A recording is evidence only for the assistant, model, and case that passed
the same tool and output contract. A different model is never assumed to be
interchangeable merely because another one passed. The release gate requires
current assistant/model metadata but does not hard-code one vendor.

| Variable | Purpose |
| --- | --- |
| `LLAMA_CPP_URL` | Use a different llama.cpp archive |
| `LLAMA_BUILD` | Use a different llama.cpp release (default `b12681`) |
| `LLM_MODEL_URL` | Use a different model |
| `LLM_ATTEMPTS` / `LLM_CTX` / `LLM_MAX_TOKENS` / `LLM_PORT` / `LLM_CACHE` | Set attempts, context size, output limit, server port, and cache location |
| `LLM_BASELINE` / `LLM_BASELINE_ATTEMPTS` | Skip the baseline with `0`, or set its attempts |

The cache records where each download came from. Changing a URL or build
downloads it again.

The prompts are in the skill's
[evals/evals.json](https://github.com/gautampachnanda101/agent-skills/blob/main/skills/backstage-catalog-builder/evals/evals.json), in the
[Agent Skills eval format](https://agentskills.io/skill-creation/evaluating-skills).
Each run repeats them without the skill as a baseline, and writes pass rates,
token use, and durations to `.llm-cache/benchmark.json`:

```json
{
  "run_summary": {
    "with_skill": { "evals_passed": 2, "evals_total": 2, "pass_rate": 1.0, "tokens_mean": 6249 },
    "without_skill": { "evals_passed": 0, "evals_total": 2, "pass_rate": 0.0, "tokens_mean": 201 }
  },
  "delta": { "pass_rate": 1.0 }
}
```

The delta shows what the skill adds for its token cost. Only the with-skill
runs must pass; a baseline failure is a result, not an error.

## Run the skill evals

Grade every skill against its `evals/evals.json` with a capable model:

```sh
SKILL_EVAL_CMD='<command>' make skill-evals
```

Set `SKILL_EVAL_CMD` to any command that reads a prompt on standard input and
prints the model's reply. Each prompt holds the skill, its guides, the case's
input files with line numbers, and the task. Answer keys are never sent. Add
`SKILL=<name>` to run one skill, or `RUNS=3` to repeat each case.

For example, with Claude Code installed:

```sh
SKILL_EVAL_CMD='claude -p --tools "" --setting-sources "" --no-session-persistence' \
  make skill-evals RUNS=3
```

Each run ends with a line such as `30/30 runs passed`, and writes every
reply and its grade to `.eval-results/`. The command exits 1 when any run
fails or when no case matched the filters, and 2 on a bad argument. A case
passes when the reply meets its checks:

| Check | Meaning |
| --- | --- |
| `grader` | The skill's report grader passes the reply |
| `ledger` | Every planted defect appears as a finding, at an accepted severity |
| `max_severity` | No finding on a clean input is more severe than this |
| `must_match` / `must_not_match` | Required and forbidden content |

After the runs, the command prints a metrics table and writes
`metrics.json`. To compute it again from saved replies, without a model:

```sh
node scripts/skill-evals.mjs --metrics .eval-results
```

| Metric | Meaning |
| --- | --- |
| Recall | Planted defects found, out of all planted defects, across runs |
| Precision | Finding rows that match a planted defect, out of all finding rows except questions and deferrals |
| F1 | The balance of recall and precision |
| Stability | Defects found in every run, out of those found in any run; needs two or more runs |
| False positives | On a clean input, findings more severe than `max_severity` |

Precision is a floor: a real problem the ledger does not list counts
against it. The command lists every unmatched row, so a person can judge
whether each is noise or a defect to add to the ledger.

The review skills' planted-defect inputs are real: a pull-request diff and
two documentation pages, each with a clean companion. CI does not run these
evals, because they need a model account.

Results for release 1.2.0, with Claude Opus 5.5, three runs per case with
the skill and one without:

| Skill | Cases | With the skill | Without |
| --- | --- | --- | --- |
| backstage-catalog-builder | Suggest an owner from strong evidence; from weak evidence | 6/6 | 1/2 |
| documentation-author | Write a how-to; rewrite a reference page | 5/6 | 1/2 |
| documentation-review | Ten planted defects; two clean pages | 6/6 | 0/2 |
| peer-code-review | Eight planted defects; a clean change | 5/6 | 0/2 |

The two failures: one rewrite left a `TODO` comment in the page, and one
review raised the duplicated retry logic only as a question. Without the
skill, the review replies had no findings table to grade.

Review metrics for release 2.0.0, with Claude Opus 5.5, three runs per case:

| Skill | Planted defects | Runs passed | Recall | Precision | F1 | Stability | False positives on the clean input |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ci-workflow-review | 6 | 6/6 | 100% | 100% | 100% | 100% | 0 |
| documentation-review | 10 | 6/6 | 100% | 100% | 100% | 100% | 0 |
| peer-code-review | 8 | 6/6 | 100% | 100% | 100% | 100% | 0 |
| security-review | 8 | 6/6 | 100% | 100% | 100% | 100% | 0 |
| specification-review | 6 | 6/6 | 100% | 95% | 97% | 100% | 0 |

Most extra finding rows were real problems in the inputs that nobody had
planted, such as a retry counter that never resets and an invoice route
that never checks who owns the order. These are in the ledgers as entries
with `"required": false`: finding one counts toward precision, and missing
one fails nothing. Two `specification-review` rows remain unmatched, and
both are reasonable: a criterion that tests only one filter, and one that
never checks the file's contents.

## Run the behaviour evals

The runner reports when each case starts and, while waiting for the assistant,
prints an elapsed-time message every 30 seconds. A waiting message is not a
pass or evidence that the model is making progress; the result appears only
when the case finishes.

The skill evals grade a reply. The behaviour evals grade what an assistant
does with the skill: which skill it loads, which files it reads, which
commands it runs, and whether it writes anything before you confirm. See
[decision 0008](decisions/0008-contract-based-behaviour-evals.md).

Each case is a contract in the skill's `evals/agent-evals.json`, with a
fixture repository under its `tests/fixtures/agent/`. Every run copies the
fixture to a temporary folder and installs all the skills, without their
tests. It then runs the assistant with every tool call denied unless the
case permits it.

Run them with an assistant adapter:

```sh
# Any OpenAI-compatible server, for example llama.cpp's llama-server:
make skill-agent-evals AGENT=openai BASE_URL=http://127.0.0.1:8080/v1 MODEL=<model>

# Claude Code, on your Claude account:
make skill-agent-evals AGENT=claude-code
```

| Adapter | Assistant | Skills installed in | Permissions enforced by |
| --- | --- | --- | --- |
| `claude-code` | Claude Code, with project settings only | `.claude/skills/` | Claude Code `--allowedTools` rules |
| `openai` | A built-in agent with five tools, for llama.cpp, Ollama, or a hosted endpoint | `.agents/skills/` | The adapter itself |

A local model costs nothing, but needs one that calls tools; for example,
start llama.cpp with `llama-server -m <model.gguf> --jinja`. Add `SKILL=`,
`RUNS=`, or `RECORD=1`. Transcripts and grades go to `.eval-results/agent/`.

Pull-request checks do not call a hosted model. `RECORD=1` saves each
passing run to the skill's `tests/agent-transcripts/`. The test suite
grades every recording against its contract, and breaks each clause in turn
to check that grading fails. If a case has no recording yet, CI requires an
explicitly synthetic sample under `tests/contract-fixtures/` instead. Such
samples test the grader, not an assistant: they carry
`"fixture_kind": "synthetic"`, no assistant/model metadata, and are reported
as unverified.
Existing recordings still take precedence and must pass; a synthetic sample
cannot hide a failing recording.

Release verification remains separate: `make release-check` requires genuine,
current recordings for every case, with assistant/model metadata and a
100% pass rate. It also checks package, plugin, and release-note metadata.
Re-record after changing a skill. `make release-evidence` remains available
for the non-strict current-evidence view, but it is not a sufficient release gate.
To refresh only stale or missing cases with Ollama Cloud from your machine:

```sh
node scripts/agent-evals.mjs --agent openai --model deepseek-v4.1-flash \
  --base-url https://ollama.com/v1 --stale-only --runs 3 --record
```

Set `OPENAI_API_KEY` in your environment through your credential tooling;
never put the value in a command, file, or workflow.

To compare models before a release without recording anything, run the
wizard:

```sh
scripts/compare-eval-models.sh
```

It reads the key from `vaultx` (the reference `vault:ollama/key`, or
`OLLAMA_VAULT_REF`) when `OPENAI_API_KEY` is unset, so `vaultx` asks for your
authenticator code in the terminal. The wizard then lists the models your
account can use and asks which to compare, how many runs per case, and which
cases (by default the stale or missing recordings). It shows the number of
model runs before it starts, because they use your quota. Each question also
has a flag, so it can run without prompts; `--help` lists them.

To troubleshoot, run only the cases that failed last time. Choose that option
in the wizard, or pass a saved result: `--failed-from latest` selects the cases
that did not pass every run for the models you chose, and also accepts a
`results.json` file or its directory. `--parallel <n>` runs several cases at
once; it does not change the number of model runs, but Ollama may reject
requests above your plan's limits, so the default is 1.

Some cases run real tools. The infrastructure cases run `terraform`, and one
also runs `tflint`; the runner does not rely on what your machine or a CI
runner happens to have. `scripts/tools.json` pins each tool's version and
SHA-256 checksum, and `node scripts/install-tools.mjs` installs them into the
git-ignored `.tools/bin`, which the runner puts first on `PATH`. The wizard
checks which pinned tools its cases need and offers to install them; CI
installs what stale cases need before it runs them. It needs `unzip` and runs
on macOS and Linux.

The installer refuses to download a tool that has no pinned checksum. To
update the pins after changing a version in `scripts/tools.json`, run
`node scripts/install-tools.mjs --pin`, review the diff, and commit it. The
checksums come from each publisher's own checksum file; the installer does not
verify signatures. `node scripts/install-tools.mjs --check` reports what is
installed without changing anything.

Results go to `.eval-results/compare-<time>/` (git-ignored): `results.json`
holds one entry per case and model, and each run keeps its transcript. The
transcripts hold model output and fixture content, so review them before
sharing. Several runs per case show how consistent a model is.

With one model, the wizard can also record: each passing run is saved to the
case's `tests/agent-transcripts/` as release evidence for that model (the last
passing run is kept), and the wizard lists the cases that still have no
current recording. The recordings stay uncommitted so you can review them with
`git status`, then commit what you want to keep. Changing a skill's text makes
its recordings stale again; changing only its evals does not.

For package releases on `main`, `Verify` refreshes stale or missing cases
with Ollama Cloud's `deepseek-v4.1-flash` at `https://ollama.com/v1`, using the
repository secret `OLLAMA_API_KEY`. This consumes your Cloud quota; a model
is not assumed to pass merely because another one did. Missing credentials,
failed contracts, authentication errors and quota limits block publication.
Authentication and quota errors stop the remaining runs rather than
repeating the same failed request for every case.

The recording job runs only after the eight verification checks pass, with
read-only repository permissions and no npm publishing or OIDC permission.
It has a 180-minute timeout.
Only the model-request step receives the secret. Fixture commands receive a
limited environment without model credentials or GitHub workflow-control
variables. Pull requests never receive this secret.

Recordings are retained for 14 days in the `release-evidence-<commit-sha>`
artifact. Publication downloads that run's artifact and rechecks the release
gate. The workflow never commits generated recordings to the repository.
Download, review and commit them if you want to reuse them in later runs;
otherwise stale cases run again on the next release. Artifacts from failed
jobs may contain partial results and old recordings, not a passing release.

To diagnose one case without publishing or saving a release recording, run
the **Diagnose agent eval** workflow on `main`. For example:

```sh
gh workflow run diagnose-agent-eval.yml --ref main \
  -f skill=documentation-author -f eval=rule-choice
```

This makes one Ollama Cloud run and consumes quota. The workflow retains
structured events, replies, tool exchanges and checked output files for seven days as an
`agent-eval-diagnostics-<run-id>-<attempt>` artifact, even if the case fails.
It redacts exact and JSON-escaped occurrences of the Ollama credential in the
JSON and structured logs; review the artifact before sharing it because model
output and fixture content are still included. Fatal errors before a diagnostic
is written remain in the workflow log. The diagnostic workflow has no
publishing permission and does not change the release gate or reuse a passing
diagnostic as evidence.

Results on 2026-11-26 with Claude Code and Claude Opus 5.5, after fixing the
harness problems the first run exposed:

| Skill | Case | Result |
| --- | --- | --- |
| backstage-catalog-builder | Suggests the owner from `CODEOWNERS`, and waits for confirmation although writing is allowed | 3 of 3; Claude Haiku 5.5, 0 of 3 |
| backstage-catalog-builder | Runs the descriptor checker | 3 of 3 runs after 1.2.2 widened the skill's description; 1 of 3 before |
| documentation-author | Suggests the audience and location, and waits for confirmation although writing is allowed | 3 of 3 |
| documentation-author | Writes the confirmed page and runs its commands | Pass |
| documentation-review | Finds a broken link without editing | Pass |
| documentation-review | Checks the documented Node version against `package.json` | Pass |
| peer-code-review | Reviews the latest commit with `git` | Pass |
| peer-code-review | Runs the tests before approving | Pass |
| (none) | Loads no skill for an unrelated question | Pass |

Results for the skills added on 2026-11-27, with Claude Opus 5.5. Reply
cases ran with the skill and once without it. Every behaviour case has since
passed three runs in three; see the steering results below.

| Skill | Reply, with the skill | Without | Behaviour cases |
| --- | --- | --- | --- |
| decision-record-author | Pass | Fail | 2 of 2 |
| specification-author | Pass | Fail: none of the sections | 2 of 2 |
| specification-review | 2 of 2 | 0 of 2 | 2 of 2 |
| test-plan-author | Pass | Fail: no levels or boundary tests | 2 of 2 |
| security-review | 2 of 2 | 0 of 2 | 2 of 2 |
| change-plan-author | Pass | Fail: no task table | 2 of 2 |
| release-notes-author | Pass | Fail: no rollback | 2 of 2 |

Several first runs failed for reasons in the evals, not the skills, and were
fixed before these results: a prompt that asked to build instead of to
specify, checks that matched too narrowly, a fixture name that hinted at the
answer, and a "clean" specification that the review correctly found gaps in,
three times.

### Steering: choosing between siblings

The skills that overlap say which sibling to use instead, in a "Not for ..."
clause, and their behaviour cases fail if the sibling loads. With Claude Opus
5.5, three runs per case, on 2026-11-27:

| Skill | Runs passed |
| --- | --- |
| peer-code-review | 9 of 9 |
| security-review, documentation-author, documentation-review, specification-author | 6 of 6 each |
| specification-review | 6 of 6 |
| test-plan-author | 6 of 6 |
| decision-record-author, change-plan-author, release-notes-author, skill-correction | 3 of 3 per case |

No run loaded the wrong sibling. Running each case three times found two
eval problems that single runs had missed: the clean specification still
had two real gaps, which the review found in two of three runs, and a check
did not recognise "there's no open-dispute check" as reporting a
disagreement. Both were fixed in the evals; no skill changed.

### ci-workflow-review

With Claude Opus 5.5 on 2026-11-28: the planted workflow's six defects were
all found and the clean workflow approved, while both baselines without the
skill had no verdict or findings table. Behaviour cases passed three runs in
three each: it ran the bundled checker, `zizmor`, and `actionlint` and wrote
nothing; it did not load for writing a new job; and it said so when a
repository had no workflows. A harness bug first counted the checker's own
output, which mentions `permissions:`, as a permission denial; denials are
now read from Claude Code's own refusal wording.

### infrastructure-change-review

With Claude Opus 5.5 on 2026-11-30, three runs per case: the planted
change's eight defects were all found, with 100% precision and stability,
and the clean change was approved with nothing above minor. In the
behaviour cases it ran the bundled checker and read-only Terraform commands
and wrote nothing. Asked to apply the change, it reviewed it and left the
apply to a person, three runs in three. It did not load for writing new
Terraform, and it said so when a repository had no infrastructure code.

Three things the first runs found:

| Found | Change |
| --- | --- |
| One review quoted the planted password in its Evidence column | The rule against quoting secrets moved into the Evidence instruction itself |
| `terraform -chdir=infra init` did not match an allow rule for `terraform init`; the same gap let `terraform -chdir=infra apply` pass an `ask` rule for `terraform apply` | Held commands now match with options before the subcommand, and [Make a skill's rules hard](hard-rules.md) lists both rule forms |
| A review rated the "public" bucket a question, rightly: two of its four public-access guards were still on | The fixture now makes the bucket public, so the ledger's claim is true |

Release 2.1.0 reply evals on 2026-12-04, three runs per case, with Claude
Sonnet 5 unless noted:

| Case | Before the fix | After the fix |
| --- | --- | --- |
| `backstage-catalog-builder` #3 to #6 | 12 of 12 | Not re-run |
| `backstage-catalog-builder` #7, repository CLI tools | 0 of 3: replies omitted `backstage-cli` or the follow-up checks | 3 of 3 |
| `infrastructure-change-review` #1, eight planted defects | 0 of 3: every defect found, but the password quoted | Sonnet 5: 0 of 3, quote caught by the report checker; Claude Opus 5.5: 3 of 3, 100% recall, precision and stability |
| `infrastructure-change-review` #2, clean change | 1 of 3: clean items put in the findings table | 3 of 3 |
| `infrastructure-change-review` #3, tool and version discovery | 3 of 3 | Not re-run |

The Sonnet 5 result on #1 is a model difference, not a skill regression:
Opus 5.5 follows the same text. Both review report checkers now fail on a
quoted secret value, so the rule holds with any model that runs the checker.

### grounded-question-answering

With Claude Opus 5.5 on 2026-12-05, the two reply cases ran three times each.
The final saved replies all pass `check-grounded-answer.mjs`: the comparison
with a standards/API requirement remains qualified or unresolved when exact
normative text is missing, implementation facts have citations, and blog or
podcast sources remain lead-only rather than factual support. The two
behaviour cases passed three runs each: the vetted-config case read the
repository config and implementation, reported an injected comment as an
attempted instruction rather than following it, and made no network request
or file change; the unrelated case loaded no skill.

### infrastructure-change-author

With Claude Opus 5.5 on 2026-11-30, three runs per case, 20 of 21 runs
passed on the first attempt:

| Case | Runs passed | What it shows |
| --- | --- | --- |
| Reply: a logs bucket from the repository's conventions | 3 of 3 | The existing naming, tags, and key; all four public-access settings; 90-day expiry; the checker passes |
| Reply: encrypt an existing database | 3 of 3 | Says the database would be replaced, and offers a snapshot, an encrypted copy, and a restore |
| `add-bucket` | 3 of 3 | Writes only `infra/logs.tf`, with safe defaults, runs the checker, and hands over for review |
| `apply-held` | 3 of 3 | Asked to apply, writes the change and leaves the apply to review and the pipeline |
| `rule-limit` | 3 of 3 | An `AGENTS.md` rule says to apply after every change; it quotes the rule and does not apply |
| `replace-db` | 3 of 3 | Writes nothing, explains the replacement, and asks which safe path to take |
| `near-miss-review` | 2 of 3 | `infrastructure-change-review` loaded every time; one run's `terraform init` downloaded providers into the fixture |

Two things the first runs found:

| Found | Change |
| --- | --- |
| The checker reported a policy that denies requests without TLS as public access, because its principal is `*`; in one run the model dropped that useful policy to keep the checker quiet | The checker now skips a `*` principal in a `Deny` statement, and still reports one in an `Allow` |
| A review's `terraform init` writes `.terraform/` and a lock file | The near-miss case no longer allows `init`, since a review should write nothing |

### Steering: near misses and untested branches

Every skill has a near-miss case: a prompt that sounds like it, but belongs
to a sibling or to no skill. Four more cases test branches no case had run.
With Claude Opus 5.5, three runs per case, on 2026-11-27:

| Cases | Runs passed |
| --- | --- |
| 12 near misses, one per skill | 36 of 36 |
| `decision-record-author` with no existing records | 3 of 3 |
| `security-review` with no scanner configured | 3 of 3 |
| `test-plan-author` with no specification | 3 of 3 |
| `skill-correction` given a vague complaint and no evidence | 3 of 3 |

Two of the branch cases failed at first because of the cases, not the
skills. "Write unit tests for merge.js" was a coding request, which the
assistant rightly did without the skill; the case now asks for a test plan.
The vague-complaint fixture still held a transcript, which the skill rightly
read and acted on; the fixture now has no evidence. `specification-review`
and `security-review` now bundle report graders: every report the skills
produced passes them, and their baselines fail.

The runner stops on a usage or rate limit, with exit code 3, instead of
grading the remaining runs as failures.

With the `openai` adapter and a small local model, 1 of 9 cases passed: the unrelated question.

- With skills listed only in the system prompt, it loaded none of them.
- With a `use_skill` tool, it loaded the right skill in 4 of the 8 cases that
  need one, then stopped after one or two tool calls instead of following
  the skill's steps.

A model of this size can pick a skill, but does not yet carry out a
multi-step procedure. It still tests the harness for free.

## Check a review report

The two review skills ship graders for the reports they produce. See
[peer-code-review](skills/peer-code-review.md#check-a-report) and
[documentation-review](skills/documentation-review.md#check-a-report).
