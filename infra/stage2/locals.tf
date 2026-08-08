locals {
  name_prefix              = "${var.project_name}-${var.environment}"
  lambda_name_transactions = "${local.name_prefix}-transactions"
  lambda_name_policies     = "${local.name_prefix}-policies"
  lambda_name_agent        = "${local.name_prefix}-agent"
}
