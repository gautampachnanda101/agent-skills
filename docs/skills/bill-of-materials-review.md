# bill-of-materials-review

**Version 1.0.3 · [`SKILL.md`](https://github.com/gautampachnanda101/agent-skills/blob/main/skills/bill-of-materials-review/SKILL.md) · plugin name `agent-skills:bill-of-materials-review`**

Checks a software or cryptographic bill of materials against what the
repository actually uses. It compares each entry with the lockfiles, manifests,
container files, and the code that calls cryptography, in both directions. It
reports components that ship but are not listed, listed components that are not
there, versions that differ from the lockfile, missing licences, unpinned
entries, and cryptographic algorithms the code uses that the bill does not
list, including weak ones. It rates each finding by what a reader who trusts
the bill would get wrong and gives a verdict: `accurate`, `accurate after
changes`, or `inaccurate`. It never edits anything and does not fetch anything
from the network.

## What it checks

Missing and stale components, versions, licences, pinning, unlisted and weak
algorithms. The report uses the same findings table as
[architecture-evidence-review](architecture-evidence-review.md) and
[peer-code-review](peer-code-review.md).

## Use it

> Do bom/sbom.cdx.json and bom/cbom.cdx.json match what the repository actually uses?

It reads CycloneDX, SPDX, or a plain list, and needs no generator. To review
code for vulnerabilities, use [security-review](security-review.md). When the
repository has a Topologue workspace and `topo` is installed, it reads the
workspace's bills as evidence.

<!-- generated:concrete-examples:start -->

## Concrete example

**Verified by:** [routing prompt fixture](https://github.com/gautampachnanda101/agent-skills/blob/main/tests/routing-prompts.json), the routing regression check, [behavior eval](https://github.com/gautampachnanda101/agent-skills/blob/main/skills/bill-of-materials-review/evals/evals.json), [recorded behavior: pass rate unmeasured; transcript: near-miss-licence](https://github.com/gautampachnanda101/agent-skills/blob/main/skills/bill-of-materials-review/tests/agent-transcripts/near-miss-licence.json).

### Prompt

> Does our SBOM match the lockfile?

### Expected result

Verdict inaccurate; findings for ws missing from the software bill, express listed at 4.18.2 where the lockfile has 4.19.2, and MD5 used in the code but missing from the cryptographic bill; left-pad listed but not present and colors without a licence are lower-rated.

<!-- generated:concrete-examples:end -->
