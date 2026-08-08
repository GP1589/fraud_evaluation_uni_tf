output "database_endpoint" {
  description = "RDS endpoint"
  value       = local.stage1.db_host
}

output "sqs_queue_url" {
  description = "SQS queue URL"
  value       = local.stage1.sqs_queue_url
}

output "ecr_repository_url" {
  description = "ECR repository URL for agent worker"
  value       = local.stage1.ecr_repository_url
}

output "lambda_agent" {
  description = "Agent worker Lambda function name"
  value       = aws_lambda_function.agent.function_name
}

output "api_gateway_url" {
  description = "API Gateway HTTP endpoint"
  value       = local.stage1.api_gateway_endpoint
}

output "lambda_transactions" {
  description = "Transactions Lambda function name"
  value       = aws_lambda_function.transactions.function_name
}

output "lambda_policies" {
  description = "Policies Lambda function name"
  value       = aws_lambda_function.policies.function_name
}

output "cloudfront_url" {
  description = "CloudFront distribution domain name"
  value       = local.stage1.cloudfront_url
}

output "s3_bucket" {
  description = "Frontend S3 bucket name"
  value       = local.stage1.s3_bucket
}

output "cloudfront_distribution_id" {
  description = "CloudFront distribution ID"
  value       = local.stage1.cloudfront_distribution_id
}
