terraform {
  backend "s3" {
    bucket       = "fraud-detection-tfstate-559050251103"
    key          = "stage2/terraform.tfstate"
    region       = "us-east-1"
    encrypt      = true
    use_lockfile = true
  }
}
