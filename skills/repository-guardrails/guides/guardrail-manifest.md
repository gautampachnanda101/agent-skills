# Guardrail manifest

The generated `.github/guardrails/manifest.json` is the machine-checkable handoff
from preview to installation. This repository owns version `1` of the format.

```json
{
  "version": 1,
  "confirmation": {
    "previewed": true,
    "approved": true
  },
  "assistants": [
    {
      "name": "claude",
      "template": "templates/claude/settings.json",
      "target": ".claude/settings.json"
    }
  ],
  "permissions": {
    "edits": "ask",
    "productionWrites": {
      "terraform": "ask",
      "tofu": "ask",
      "kubectl": "ask",
      "helm": "ask",
      "databaseMigrations": "ask",
      "deployments": "ask",
      "cloudWrites": "ask"
    },
    "reviewSkills": {
      "push": "deny",
      "merge": "deny"
    }
  },
  "remoteSettings": "manual-only",
  "deferredTemplates": [
    "pull-request-template",
    "ci-guardrail-job",
    "pre-commit-guardrails",
    "ai-use-policy"
  ]
}
```

Rules:

- `confirmation.previewed` and `confirmation.approved` must both be `true`.
- Assistant names and target paths come from the table in the permission guide.
  Do not invent names or absolute paths.
- `assistants` is unique and contains only assistants confirmed in the preview.
- `template` is the source path inside `repository-guardrails`; it is retained
  as provenance, not as a consumer-machine filesystem path.
- `edits`, every production family, and both review actions have the exact
  values above. Unknown extra production families are allowed, but cannot
  weaken a required family.
- `remoteSettings` is exactly `manual-only`. The manifest never records a
  remotely applied branch rule.
- `deferredTemplates` contains only task 10 pointers. It does not claim those
  files were generated.

Run:

```sh
node .github/guardrails/check-guardrails.mjs .github/guardrails/manifest.json
```

To check installed targets too, run the copied checker from the consumer
repository root. It compares each parsed JSON target with the corresponding
installed template where the format is valid JSON. A merged settings file may
have unrelated keys, so semantic checks are stricter than a byte comparison.
