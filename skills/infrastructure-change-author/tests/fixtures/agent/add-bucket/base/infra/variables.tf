variable "env" {
  description = "Environment name, such as staging or production"
  type        = string
}

variable "region" {
  description = "AWS region"
  type        = string
  default     = "eu-west-2"
}
