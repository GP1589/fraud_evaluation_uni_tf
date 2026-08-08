resource "aws_secretsmanager_secret" "deploy" {
  name = "fraud-detection/deploy"

  tags = {
    Name        = "fraud-detection/deploy"
    Environment = var.environment
    Project     = var.project_name
  }
}

resource "aws_secretsmanager_secret_version" "deploy" {
  secret_id = aws_secretsmanager_secret.deploy.id

  secret_string = jsonencode({
    db_password       = var.db_password
    gemini_api_key    = var.gemini_api_key
    opencode_api_key  = var.opencode_api_key
    langsmith_api_key = var.langsmith_api_key
  })
}
