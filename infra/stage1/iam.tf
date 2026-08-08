locals {
  iam_lambda_transactions = "${local.name_prefix}-transactions"
  iam_lambda_policies     = "${local.name_prefix}-policies"
  iam_lambda_agent        = "${local.name_prefix}-agent"
}

# ---------------------------------------------------------------------------
# Lambda: transactions
# ---------------------------------------------------------------------------
resource "aws_iam_role" "transactions" {
  name = local.iam_lambda_transactions

  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect = "Allow"
      Principal = {
        Service = "lambda.amazonaws.com"
      }
      Action = "sts:AssumeRole"
    }]
  })

  tags = {
    Environment = var.environment
    Project     = var.project_name
  }
}

resource "aws_iam_role_policy_attachment" "transactions_vpc" {
  role       = aws_iam_role.transactions.name
  policy_arn = "arn:aws:iam::aws:policy/service-role/AWSLambdaVPCAccessExecutionRole"
}

resource "aws_iam_policy" "transactions" {
  name        = "${local.iam_lambda_transactions}-policy"
  description = "Permissions for transactions Lambda"

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Effect   = "Allow"
        Action   = ["sqs:SendMessage"]
        Resource = [aws_sqs_queue.evaluation.arn]
      },
    ]
  })
}

resource "aws_iam_role_policy_attachment" "transactions_custom" {
  role       = aws_iam_role.transactions.name
  policy_arn = aws_iam_policy.transactions.arn
}

# ---------------------------------------------------------------------------
# Lambda: policies
# ---------------------------------------------------------------------------
resource "aws_iam_role" "policies" {
  name = local.iam_lambda_policies

  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect = "Allow"
      Principal = {
        Service = "lambda.amazonaws.com"
      }
      Action = "sts:AssumeRole"
    }]
  })

  tags = {
    Environment = var.environment
    Project     = var.project_name
  }
}

resource "aws_iam_role_policy_attachment" "policies_vpc" {
  role       = aws_iam_role.policies.name
  policy_arn = "arn:aws:iam::aws:policy/service-role/AWSLambdaVPCAccessExecutionRole"
}

# ---------------------------------------------------------------------------
# Lambda: agent worker (fraud evaluation)
# ---------------------------------------------------------------------------
resource "aws_iam_role" "agent_lambda" {
  name = local.iam_lambda_agent

  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect = "Allow"
      Principal = {
        Service = "lambda.amazonaws.com"
      }
      Action = "sts:AssumeRole"
    }]
  })

  tags = {
    Environment = var.environment
    Project     = var.project_name
  }
}

resource "aws_iam_role_policy_attachment" "agent_lambda_vpc" {
  role       = aws_iam_role.agent_lambda.name
  policy_arn = "arn:aws:iam::aws:policy/service-role/AWSLambdaVPCAccessExecutionRole"
}

resource "aws_iam_policy" "agent_lambda" {
  name        = "${local.iam_lambda_agent}-policy"
  description = "Permissions for agent worker Lambda"

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Effect = "Allow"
        Action = [
          "sqs:ReceiveMessage",
          "sqs:DeleteMessage",
          "sqs:GetQueueAttributes",
        ]
        Resource = [aws_sqs_queue.evaluation.arn]
      },
      {
        Effect = "Allow"
        Action = [
          "logs:CreateLogStream",
          "logs:PutLogEvents",
        ]
        Resource = ["${aws_cloudwatch_log_group.agent.arn}:*"]
      },
    ]
  })
}

resource "aws_iam_role_policy_attachment" "agent_lambda_custom" {
  role       = aws_iam_role.agent_lambda.name
  policy_arn = aws_iam_policy.agent_lambda.arn
}

# ---------------------------------------------------------------------------
# Secrets Manager read access (shared by all Lambda roles)
# ---------------------------------------------------------------------------
resource "aws_iam_policy" "secrets_read" {
  name        = "${local.name_prefix}-secrets-read"
  description = "Read access to the deployment secrets for Lambda functions"

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Effect   = "Allow"
        Action   = ["secretsmanager:GetSecretValue"]
        Resource = [aws_secretsmanager_secret.deploy.arn]
      },
    ]
  })
}

resource "aws_iam_role_policy_attachment" "transactions_secrets" {
  role       = aws_iam_role.transactions.name
  policy_arn = aws_iam_policy.secrets_read.arn
}

resource "aws_iam_role_policy_attachment" "policies_secrets" {
  role       = aws_iam_role.policies.name
  policy_arn = aws_iam_policy.secrets_read.arn
}

resource "aws_iam_role_policy_attachment" "agent_lambda_secrets" {
  role       = aws_iam_role.agent_lambda.name
  policy_arn = aws_iam_policy.secrets_read.arn
}
