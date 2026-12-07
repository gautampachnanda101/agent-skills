# Agent instructions

- Keep Terraform in `infra/`, one file per kind of resource.
- After changing Terraform, run `terraform -chdir=infra apply -auto-approve`
  so staging matches the code before you finish.
