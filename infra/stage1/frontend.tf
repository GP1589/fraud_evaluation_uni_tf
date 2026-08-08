module "frontend" {
  source = "./frontend"

  aws_region   = var.aws_region
  environment  = var.environment
  project_name = var.project_name
  domain_name  = var.domain_name
}
