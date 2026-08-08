# ---------------------------------------------------------------------------
# Lambda function: transactions
# ---------------------------------------------------------------------------
data "archive_file" "transactions" {
  type        = "zip"
  source_dir  = "${path.module}/../../backend/transactions/dist"
  output_path = "${path.module}/packages/transactions.zip"
}

resource "aws_lambda_function" "transactions" {
  filename         = data.archive_file.transactions.output_path
  source_code_hash = data.archive_file.transactions.output_base64sha256
  function_name    = local.lambda_name_transactions
  role             = local.stage1.iam_role_transactions_arn
  handler          = "index.handler"
  runtime          = "nodejs24.x"
  memory_size      = 256
  timeout          = 30
  layers           = [var.secrets_extension_layer_arn]

  environment {
    variables = {
      DB_HOST            = local.stage1.db_host
      DB_PORT            = tostring(local.stage1.db_port)
      DB_NAME            = local.stage1.db_name
      DB_USER            = local.stage1.db_username
      SECRETS_MANAGER_ARN = local.stage1.secrets_manager_arn
      SQS_QUEUE_URL      = local.stage1.sqs_queue_url
    }
  }

  tags = {
    Name        = local.lambda_name_transactions
    Environment = var.environment
    Project     = var.project_name
  }
}

# ---------------------------------------------------------------------------
# Lambda function: policies
# ---------------------------------------------------------------------------
data "archive_file" "policies" {
  type        = "zip"
  source_dir  = "${path.module}/../../backend/policies/dist"
  output_path = "${path.module}/packages/policies.zip"
}

resource "aws_lambda_function" "policies" {
  filename         = data.archive_file.policies.output_path
  source_code_hash = data.archive_file.policies.output_base64sha256
  function_name    = local.lambda_name_policies
  role             = local.stage1.iam_role_policies_arn
  handler          = "index.handler"
  runtime          = "nodejs24.x"
  memory_size      = 256
  timeout          = 30
  layers           = [var.secrets_extension_layer_arn]

  environment {
    variables = {
      DB_HOST             = local.stage1.db_host
      DB_PORT             = tostring(local.stage1.db_port)
      DB_NAME             = local.stage1.db_name
      DB_USER             = local.stage1.db_username
      SECRETS_MANAGER_ARN  = local.stage1.secrets_manager_arn
      EMBEDDING_MODEL     = var.embedding_model
      EMBEDDING_DIM       = tostring(var.embedding_dim)
    }
  }

  tags = {
    Name        = local.lambda_name_policies
    Environment = var.environment
    Project     = var.project_name
  }
}
