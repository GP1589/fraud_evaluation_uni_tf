data "terraform_remote_state" "stage1" {
  backend = "s3"

  config = {
    bucket       = var.tfstate_bucket
    key          = "stage1/terraform.tfstate"
    region       = var.aws_region
    use_lockfile = true
  }
}

# Aliases for cleaner access
locals {
  stage1 = data.terraform_remote_state.stage1.outputs
}
