# ---------------------------------------------------------------------------
# API Gateway → Lambda integrations
# ---------------------------------------------------------------------------
resource "aws_apigatewayv2_integration" "transactions" {
  api_id                 = local.stage1.api_gateway_id
  integration_type       = "AWS_PROXY"
  payload_format_version = "2.0"
  integration_uri        = aws_lambda_function.transactions.invoke_arn
}

resource "aws_apigatewayv2_integration" "policies" {
  api_id                 = local.stage1.api_gateway_id
  integration_type       = "AWS_PROXY"
  payload_format_version = "2.0"
  integration_uri        = aws_lambda_function.policies.invoke_arn
}

# ---------------------------------------------------------------------------
# API Gateway routes
#
# Method-specific routes (not ANY) so OPTIONS preflight requests do NOT match
# a route and API Gateway responds to them automatically with the CORS
# configuration. ANY routes would forward OPTIONS to the Lambda, which returns
# 404 and breaks the browser CORS preflight.
# ---------------------------------------------------------------------------
resource "aws_apigatewayv2_route" "transactions_list" {
  api_id    = local.stage1.api_gateway_id
  route_key = "GET /api/v1/transactions"
  target    = "integrations/${aws_apigatewayv2_integration.transactions.id}"
}

resource "aws_apigatewayv2_route" "transactions_any_get" {
  api_id    = local.stage1.api_gateway_id
  route_key = "GET /api/v1/transactions/{proxy+}"
  target    = "integrations/${aws_apigatewayv2_integration.transactions.id}"
}

resource "aws_apigatewayv2_route" "transactions_any_post" {
  api_id    = local.stage1.api_gateway_id
  route_key = "POST /api/v1/transactions/{proxy+}"
  target    = "integrations/${aws_apigatewayv2_integration.transactions.id}"
}

# ---------------------------------------------------------------------------
# API de casos y HITL (backend, no el agente): POST/GET /api/v1/cases
# ---------------------------------------------------------------------------
resource "aws_apigatewayv2_route" "cases_list_get" {
  api_id    = local.stage1.api_gateway_id
  route_key = "GET /api/v1/cases"
  target    = "integrations/${aws_apigatewayv2_integration.transactions.id}"
}

resource "aws_apigatewayv2_route" "cases_list_post" {
  api_id    = local.stage1.api_gateway_id
  route_key = "POST /api/v1/cases"
  target    = "integrations/${aws_apigatewayv2_integration.transactions.id}"
}

resource "aws_apigatewayv2_route" "cases_any_get" {
  api_id    = local.stage1.api_gateway_id
  route_key = "GET /api/v1/cases/{proxy+}"
  target    = "integrations/${aws_apigatewayv2_integration.transactions.id}"
}

resource "aws_apigatewayv2_route" "cases_any_post" {
  api_id    = local.stage1.api_gateway_id
  route_key = "POST /api/v1/cases/{proxy+}"
  target    = "integrations/${aws_apigatewayv2_integration.transactions.id}"
}

# Health / readiness (sin prefijo /api/v1)
resource "aws_apigatewayv2_route" "health" {
  api_id    = local.stage1.api_gateway_id
  route_key = "GET /health"
  target    = "integrations/${aws_apigatewayv2_integration.transactions.id}"
}

resource "aws_apigatewayv2_route" "ready" {
  api_id    = local.stage1.api_gateway_id
  route_key = "GET /ready"
  target    = "integrations/${aws_apigatewayv2_integration.transactions.id}"
}

resource "aws_apigatewayv2_route" "policies_list" {
  api_id    = local.stage1.api_gateway_id
  route_key = "GET /api/v1/policies"
  target    = "integrations/${aws_apigatewayv2_integration.policies.id}"
}

resource "aws_apigatewayv2_route" "policies_create" {
  api_id    = local.stage1.api_gateway_id
  route_key = "POST /api/v1/policies"
  target    = "integrations/${aws_apigatewayv2_integration.policies.id}"
}

resource "aws_apigatewayv2_route" "policies_any_get" {
  api_id    = local.stage1.api_gateway_id
  route_key = "GET /api/v1/policies/{proxy+}"
  target    = "integrations/${aws_apigatewayv2_integration.policies.id}"
}

resource "aws_apigatewayv2_route" "policies_any_put" {
  api_id    = local.stage1.api_gateway_id
  route_key = "PUT /api/v1/policies/{proxy+}"
  target    = "integrations/${aws_apigatewayv2_integration.policies.id}"
}

resource "aws_apigatewayv2_route" "policies_any_delete" {
  api_id    = local.stage1.api_gateway_id
  route_key = "DELETE /api/v1/policies/{proxy+}"
  target    = "integrations/${aws_apigatewayv2_integration.policies.id}"
}

# ---------------------------------------------------------------------------
# Lambda resource-based policy for API Gateway invocation
# ---------------------------------------------------------------------------
resource "aws_lambda_permission" "transactions" {
  statement_id  = "AllowAPIGatewayInvoke"
  action        = "lambda:InvokeFunction"
  function_name = aws_lambda_function.transactions.function_name
  principal     = "apigateway.amazonaws.com"
  source_arn    = "${local.stage1.api_gateway_execution_arn}/*/*/api/v1/transactions/*"
}

resource "aws_lambda_permission" "transactions_root" {
  statement_id  = "AllowAPIGatewayInvokeRoot"
  action        = "lambda:InvokeFunction"
  function_name = aws_lambda_function.transactions.function_name
  principal     = "apigateway.amazonaws.com"
  source_arn    = "${local.stage1.api_gateway_execution_arn}/*/*/api/v1/transactions"
}

resource "aws_lambda_permission" "transactions_cases" {
  statement_id  = "AllowAPIGatewayInvokeCases"
  action        = "lambda:InvokeFunction"
  function_name = aws_lambda_function.transactions.function_name
  principal     = "apigateway.amazonaws.com"
  source_arn    = "${local.stage1.api_gateway_execution_arn}/*/*/api/v1/cases/*"
}

resource "aws_lambda_permission" "transactions_cases_root" {
  statement_id  = "AllowAPIGatewayInvokeCasesRoot"
  action        = "lambda:InvokeFunction"
  function_name = aws_lambda_function.transactions.function_name
  principal     = "apigateway.amazonaws.com"
  source_arn    = "${local.stage1.api_gateway_execution_arn}/*/*/api/v1/cases"
}

resource "aws_lambda_permission" "transactions_health" {
  statement_id  = "AllowAPIGatewayInvokeHealth"
  action        = "lambda:InvokeFunction"
  function_name = aws_lambda_function.transactions.function_name
  principal     = "apigateway.amazonaws.com"
  source_arn    = "${local.stage1.api_gateway_execution_arn}/*/*/health"
}

resource "aws_lambda_permission" "transactions_ready" {
  statement_id  = "AllowAPIGatewayInvokeReady"
  action        = "lambda:InvokeFunction"
  function_name = aws_lambda_function.transactions.function_name
  principal     = "apigateway.amazonaws.com"
  source_arn    = "${local.stage1.api_gateway_execution_arn}/*/*/ready"
}

resource "aws_lambda_permission" "policies" {
  statement_id  = "AllowAPIGatewayInvoke"
  action        = "lambda:InvokeFunction"
  function_name = aws_lambda_function.policies.function_name
  principal     = "apigateway.amazonaws.com"
  source_arn    = "${local.stage1.api_gateway_execution_arn}/*/*/api/v1/policies/*"
}

resource "aws_lambda_permission" "policies_root" {
  statement_id  = "AllowAPIGatewayInvokeRoot"
  action        = "lambda:InvokeFunction"
  function_name = aws_lambda_function.policies.function_name
  principal     = "apigateway.amazonaws.com"
  source_arn    = "${local.stage1.api_gateway_execution_arn}/*/*/api/v1/policies"
}
