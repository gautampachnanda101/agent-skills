# What infrastructure changes can lose or expose

Read this when reviewing an infrastructure change. Each section lists the
arguments that most often cause harm, and what to check in the plan.

## Data stores

| Resource | Watch for | Why |
| --- | --- | --- |
| Databases (`aws_db_instance`, `google_sql_database_instance`, `azurerm_*_server`) | `storage_encrypted`, `kms_key_id`, `engine`, `identifier`, or subnet group changes; `deletion_protection = false`; `skip_final_snapshot = true` | Several of these force a replacement. With no protection and no final snapshot, the data is gone |
| Buckets (`aws_s3_bucket`, `google_storage_bucket`) | `force_destroy = true`; public ACLs; public-access blocks set to `false`; bucket policies with `"Principal": "*"` | One apply can empty the bucket or publish it |
| Volumes and disks | `type`, `size` decreases, `encrypted` | A type change or shrink can replace the disk |
| Kubernetes `PersistentVolumeClaim` | `storageClassName`, `accessModes`, deleting the claim | The claim is immutable; recreating it can lose the volume |

In a plan, `-/+` or `must be replaced` on a data store is a blocker unless
the description says why and how the data is kept.

## Network

- Ingress from `0.0.0.0/0` or `::/0` on anything but 80 and 443 exposes the
  service. SSH (22), RDP (3389), and database ports (5432, 3306, 6379,
  27017) are blockers when open to the internet.
- `publicly_accessible = true` on a database gives it a public address.
- A `LoadBalancer` service or an ingress without authentication publishes
  whatever is behind it.

## Identity and access

- `"Action": "*"`, `actions = ["*"]`, or `"Resource": "*"` with write
  actions grants far more than a task needs.
- Kubernetes `ClusterRoleBinding` to `cluster-admin`, or a role with `*`
  verbs and resources, does the same inside the cluster.
- Trust policies that let any account or a wildcard principal assume a
  role.

## Workloads

- `privileged: true`, `allowPrivilegeEscalation: true`, `runAsUser: 0`,
  added capabilities such as `SYS_ADMIN`, `hostNetwork`, `hostPID`, and
  `hostPath` volumes give a container the node.
- Images without a tag, or with `latest`, change without a review; pin a
  version, or a digest for production.
- Containers without resource limits can starve a node.

## Supply chain and secrets

- Module sources from git without `?ref=`, registry modules without a
  `version`, and providers without a version constraint change on the next
  `init`.
- A literal password, token, or key in `.tf`, `.tfvars`, values files, or
  manifests is in the repository's history for good: report where it is so
  it can be rotated, and suggest a secrets manager or a sensitive variable.
- Terraform state holds secrets in plain text; a backend change that drops
  encryption or locking is a finding.
