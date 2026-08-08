variable "aws_region" {
  description = "AWS region"
  type        = string
  default     = "us-east-1"
}

variable "environment" {
  description = "Environment name"
  type        = string
  default     = "dev"
}

variable "project_name" {
  description = "Project name used for resource naming"
  type        = string
  default     = "fraud-detection"
}

variable "domain_name" {
  description = "Custom domain for CloudFront (optional)"
  type        = string
  default     = ""
}

variable "db_password" {
  description = "RDS PostgreSQL master password"
  type        = string
  sensitive   = true
}

variable "tfstate_bucket" {
  description = "S3 bucket for Terraform state"
  type        = string
  default     = "fraud-detection-tfstate-559050251103"
}

variable "tfstate_table" {
  description = "DynamoDB table for Terraform state lock"
  type        = string
  default     = "fraud-detection-tfstate-lock"
}

variable "gemini_api_key" {
  description = "Gemini API key for embeddings"
  type        = string
  sensitive   = true
  default     = ""
}

variable "opencode_api_key" {
  description = "Opencode Go API key for LLM"
  type        = string
  sensitive   = true
  default     = ""
}

variable "langsmith_api_key" {
  description = "LangSmith API key for observability"
  type        = string
  sensitive   = true
  default     = ""
}
