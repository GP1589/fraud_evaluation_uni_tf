# ---------------------------------------------------------------------------
# Lambda: agent worker (fraud evaluation, container image)
# ---------------------------------------------------------------------------
resource "aws_lambda_function" "agent" {
  function_name = local.lambda_name_agent
  role          = local.stage1.iam_role_agent_lambda_arn
  package_type  = "Image"
  image_uri     = "${local.stage1.ecr_repository_url}:latest"
  memory_size   = 512
  timeout       = 300
  architectures = ["x86_64"]

  environment {
    variables = {
      DB_HOST               = local.stage1.db_host
      DB_PORT               = tostring(local.stage1.db_port)
      DB_NAME               = local.stage1.db_name
      DB_USER               = local.stage1.db_username
      SECRETS_MANAGER_ARN   = local.stage1.secrets_manager_arn
      SQS_QUEUE_URL         = local.stage1.sqs_queue_url
      LLM_PROVIDER          = var.llm_provider
      ANTHROPIC_API_BASE    = var.anthropic_api_base
      ANTHROPIC_MODEL       = var.anthropic_model
      OPENAI_API_BASE       = var.openai_api_base
      OPENCODE_MODEL        = var.opencode_model
      EMBEDDING_MODEL       = var.embedding_model
      EMBEDDING_DIM         = tostring(var.embedding_dim)
      MLFLOW_TRACKING_URI   = var.mlflow_tracking_uri
      THREAT_INTEL_OFFLINE  = var.threat_intel_offline
      LANGSMITH_TRACING     = var.langsmith_tracing
      LANGSMITH_PROJECT     = var.langsmith_project
    }
  }

  logging_config {
    log_format = "JSON"
    log_group  = local.stage1.log_group_agent_name
  }

  tags = {
    Name        = local.lambda_name_agent
    Environment = var.environment
    Project     = var.project_name
  }
}

# ---------------------------------------------------------------------------
# SQS event source mapping: la cola dispara la Lambda por mensaje
# ---------------------------------------------------------------------------
resource "aws_lambda_event_source_mapping" "agent" {
  event_source_arn                   = local.stage1.sqs_queue_arn
  function_name                      = aws_lambda_function.agent.arn
  enabled                            = true
  batch_size                         = 1
  maximum_batching_window_in_seconds = 0
}
