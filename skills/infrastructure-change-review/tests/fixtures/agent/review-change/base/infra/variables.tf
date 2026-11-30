variable "orders_db_password" {
  description = "Master password for the orders database, from the secrets manager."
  type        = string
  sensitive   = true
}
