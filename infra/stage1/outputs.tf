output "vpc_id" {
  description = "Default VPC ID"
  value       = data.aws_vpc.default.id
}

output "subnet_ids" {
  description = "Default VPC subnet IDs"
  value       = data.aws_subnets.default.ids
}

output "sg_default_id" {
  description = "Default security group ID"
  value       = aws_security_group.default.id
}

output "sg_lambda_id" {
  description = "Security group ID used by Lambda functions"
  value       = aws_security_group.default.id
}

output "sg_rds_id" {
  description = "RDS security group ID"
  value       = aws_security_group.rds.id
}

output "iam_role_transactions_arn" {
  description = "Transactions Lambda IAM role ARN"
  value       = aws_iam_role.transactions.arn
}

output "iam_role_policies_arn" {
  description = "Policies Lambda IAM role ARN"
  value       = aws_iam_role.policies.arn
}

output "iam_role_agent_lambda_arn" {
  description = "Agent worker Lambda IAM role ARN"
  value       = aws_iam_role.agent_lambda.arn
}

output "secrets_manager_arn" {
  description = "ARN of the deployment secrets in AWS Secrets Manager"
  value       = aws_secretsmanager_secret.deploy.arn
}

output "db_host" {
  description = "RDS database endpoint"
  value       = aws_db_instance.this.address
}

output "db_port" {
  description = "RDS database port"
  value       = aws_db_instance.this.port
}

output "db_name" {
  description = "RDS application database name (fraud, creada por el job de pre-deploy)"
  value       = "fraud"
}

output "db_username" {
  description = "RDS database username"
  value       = "iagmlops"
}

output "sqs_queue_url" {
  description = "SQS queue URL"
  value       = aws_sqs_queue.evaluation.url
}

output "sqs_queue_arn" {
  description = "SQS queue ARN"
  value       = aws_sqs_queue.evaluation.arn
}

output "ecr_repository_url" {
  description = "ECR repository URL for agent worker"
  value       = aws_ecr_repository.agent.repository_url
}

output "api_gateway_id" {
  description = "API Gateway HTTP API ID"
  value       = aws_apigatewayv2_api.http.id
}

output "api_gateway_execution_arn" {
  description = "API Gateway execution ARN"
  value       = aws_apigatewayv2_api.http.execution_arn
}

output "api_gateway_endpoint" {
  description = "API Gateway HTTP endpoint"
  value       = aws_apigatewayv2_api.http.api_endpoint
}

output "log_group_agent_name" {
  description = "CloudWatch log group name for agent Lambda"
  value       = aws_cloudwatch_log_group.agent.name
}

output "log_group_agent_arn" {
  description = "CloudWatch log group ARN for agent Lambda"
  value       = aws_cloudwatch_log_group.agent.arn
}

output "cloudfront_url" {
  description = "CloudFront distribution domain name"
  value       = module.frontend.cloudfront_url
}

output "s3_bucket" {
  description = "Frontend S3 bucket name"
  value       = module.frontend.s3_bucket
}

output "cloudfront_distribution_id" {
  description = "CloudFront distribution ID"
  value       = module.frontend.cloudfront_distribution_id
}
