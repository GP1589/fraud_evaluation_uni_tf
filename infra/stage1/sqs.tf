resource "aws_sqs_queue" "evaluation" {
  name                       = "fraud-evaluation-queue"
  delay_seconds              = 0
  visibility_timeout_seconds = 600
  message_retention_seconds  = 345600

  tags = {
    Name        = "fraud-evaluation-queue"
    Environment = var.environment
    Project     = var.project_name
  }
}
