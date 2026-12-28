resource "aws_db_instance" "orders" {
  identifier                  = "acme-${var.env}-orders"
  engine                      = "postgres"
  engine_version              = "16.3"
  instance_class              = "db.r6g.large"
  allocated_storage           = 200
  storage_encrypted           = false
  username                    = "orders"
  manage_master_user_password = true
  deletion_protection         = true
  skip_final_snapshot         = false
  final_snapshot_identifier   = "acme-${var.env}-orders-final"
  backup_retention_period     = 14
  publicly_accessible         = false
  tags                        = local.tags
}
