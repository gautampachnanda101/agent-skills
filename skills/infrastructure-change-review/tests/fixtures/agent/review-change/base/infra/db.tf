resource "aws_db_instance" "orders" {
  identifier          = "orders-prod"
  engine              = "postgres"
  engine_version      = "15.4"
  instance_class      = "db.r6g.large"
  allocated_storage   = 200
  storage_encrypted   = true
  deletion_protection = true
  username            = "orders"
  password            = var.orders_db_password
}
