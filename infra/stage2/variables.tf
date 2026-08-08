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

variable "db_password" {
  description = "RDS PostgreSQL password"
  type        = string
  sensitive   = true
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

variable "opencode_api_base" {
  description = "Opencode Go API base URL"
  type        = string
  default     = "https://opencode.ai/zen/go/v1"
}

variable "opencode_model" {
  description = "Opencode Go model name"
  type        = string
  default     = "qwen3.7-plus"
}

variable "llm_provider" {
  description = "LLM provider: anthropic (deployment) | openai-compatible (dev)"
  type        = string
  default     = "openai-compatible"
}

variable "anthropic_api_base" {
  description = "Anthropic-compatible API base URL"
  type        = string
  default     = "https://opencode.ai/zen/go/v1"
}

variable "anthropic_api_key" {
  description = "Anthropic (or opencode dev) API key"
  type        = string
  sensitive   = true
  default     = ""
}

variable "anthropic_model" {
  description = "Anthropic model name"
  type        = string
  default     = "qwen3.7-plus"
}

variable "openai_api_base" {
  description = "OpenAI-compatible API base URL (dev provider)"
  type        = string
  default     = "https://opencode.ai/zen/go/v1"
}

variable "openai_api_key" {
  description = "OpenAI-compatible API key (dev provider)"
  type        = string
  sensitive   = true
  default     = ""
}

variable "embedding_model" {
  description = "Gemini embedding model"
  type        = string
  default     = "gemini-embedding-2"
}

variable "embedding_dim" {
  description = "Embedding dimension"
  type        = number
  default     = 3072
}

variable "mlflow_tracking_uri" {
  description = "MLflow tracking URI (optional; harness runs without it)"
  type        = string
  default     = ""
}

variable "threat_intel_offline" {
  description = "Disable external threat intel (evaluation mode)"
  type        = string
  default     = "true"
}

variable "langsmith_api_key" {
  description = "LangSmith API key for observability"
  type        = string
  sensitive   = true
  default     = ""
}

variable "langsmith_tracing" {
  description = "Enable LangSmith tracing"
  type        = string
  default     = "true"
}

variable "langsmith_project" {
  description = "LangSmith project name"
  type        = string
  default     = "fraud-agent"
}

variable "secrets_extension_layer_arn" {
  description = "ARN of the AWS Parameters and Secrets Lambda Extension layer"
  type        = string
  default     = "arn:aws:lambda:us-east-1:177933569100:layer:AWS-Parameters-and-Secrets-Lambda-Extension:2"
}
