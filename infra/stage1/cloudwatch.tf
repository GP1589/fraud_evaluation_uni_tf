resource "aws_cloudwatch_log_group" "agent" {
  name              = "/aws/lambda/${local.name_prefix}-agent"
  retention_in_days = 30

  tags = {
    Name        = "${local.name_prefix}-agent-logs"
    Environment = var.environment
    Project     = var.project_name
  }
}
