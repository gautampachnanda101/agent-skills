resource "aws_kms_key" "data" {
  description         = "Orders data at rest"
  enable_key_rotation = true
  tags                = local.tags
}
