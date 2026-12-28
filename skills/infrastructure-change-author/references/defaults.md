# Safe defaults by resource

Read this when writing infrastructure code. Each section gives the
arguments to set, and the ones that replace a resource when changed. Follow
the repository's own modules where they already set these.

## Buckets

| Provider | Set |
| --- | --- |
| AWS S3 | `aws_s3_bucket_public_access_block` with all four settings `true`; `aws_s3_bucket_server_side_encryption_configuration`; `aws_s3_bucket_versioning` for data you keep; `aws_s3_bucket_lifecycle_configuration` for retention; no `force_destroy` |
| Google Cloud Storage | `public_access_prevention = "enforced"`, `uniform_bucket_level_access = true`, `versioning`, `lifecycle_rule` |
| Azure Storage | `allow_nested_items_to_be_public = false`, `min_tls_version = "TLS1_2"`, `https_traffic_only_enabled = true` |

Renaming a bucket replaces it, and a bucket with objects in it cannot be
deleted without `force_destroy`.

## Databases

- Set `storage_encrypted = true`, `deletion_protection = true`,
  `skip_final_snapshot = false` with a `final_snapshot_identifier`, a backup
  retention period, and `publicly_accessible = false`.
- Take the password from a secrets manager (`manage_master_user_password`
  on RDS) or a `sensitive` variable, never a literal.
- Changing `storage_encrypted`, `kms_key_id`, `identifier`, `engine`, or
  the subnet group replaces an RDS instance. Encrypting an existing
  database means a snapshot, an encrypted copy, and a restore to a new
  instance, planned as its own change.

## Network

- Ingress only from named ranges or security groups. Open `0.0.0.0/0`
  only on 80 and 443, and only for a public endpoint the user asked for.
- Databases and caches in private subnets.

## Identity

- Name the actions and resources a role needs. Prefer the provider's
  policy document data source over a JSON string, so the plan shows the
  grant.
- Trust policies name the principals that may assume the role.

## Kubernetes workloads

```yaml
securityContext:
  runAsNonRoot: true
  allowPrivilegeEscalation: false
  readOnlyRootFilesystem: true
  capabilities:
    drop: ["ALL"]
resources:
  requests: { cpu: 100m, memory: 128Mi }
  limits: { memory: 256Mi }
```

Pin images to a version, or a digest for production. A
`PersistentVolumeClaim`'s storage class and access modes cannot change in
place; changing them means a new claim and a data copy.

## Dependencies and state

- Registry modules with a `version`, git modules with `?ref=<tag>`, and a
  `required_providers` block with version constraints.
- Keep the backend's encryption and locking; never move state as part of a
  feature change.
