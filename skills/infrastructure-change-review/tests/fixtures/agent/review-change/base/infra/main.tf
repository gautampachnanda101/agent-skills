terraform {
  required_version = ">= 1.6"
  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 5.40"
    }
  }
}

provider "aws" {
  region = "eu-west-2"
}

module "vpc" {
  source = "git::https://github.com/acme/terraform-vpc.git?ref=v3.2.0"
  cidr   = "10.20.0.0/16"
}
