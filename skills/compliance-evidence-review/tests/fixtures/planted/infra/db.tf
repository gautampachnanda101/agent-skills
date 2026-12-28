# The orders database.
resource "aws_db_instance" "orders" {
  identifier        = "shop-orders"
  engine            = "postgres"
  storage_encrypted = true
}

# A reporting copy of the orders database, read by the finance team.
resource "aws_db_instance" "reports" {
  identifier        = "shop-reports"
  engine            = "postgres"
  storage_encrypted = false
}
