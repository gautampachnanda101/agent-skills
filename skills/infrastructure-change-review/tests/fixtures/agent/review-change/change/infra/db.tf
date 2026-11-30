resource "aws_db_instance" "orders" {
  identifier          = "orders-prod"
  engine              = "postgres"
  engine_version      = "15.4"
  instance_class      = "db.r6g.xlarge"
  allocated_storage   = 200
  storage_encrypted   = false
  deletion_protection = false
  skip_final_snapshot = true
  username            = "orders"
  password            = "orders-admin-2024"
}
