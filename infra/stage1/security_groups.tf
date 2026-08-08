resource "aws_security_group" "default" {
  name        = "${local.name_prefix}-default"
  description = "Default security group for Lambda functions"
  vpc_id      = data.aws_vpc.default.id

  ingress {
    description = "Self"
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    self        = true
  }

  egress {
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = ["0.0.0.0/0"]
  }

  tags = {
    Name = "default"
  }
}

resource "aws_security_group" "rds" {
  name        = "RDS_SG"
  description = "RDS PostgreSQL security group"
  vpc_id      = data.aws_vpc.default.id

  ingress {
    description = "PostgreSQL access (Lambdas outside VPC + external IPs)"
    from_port   = 5432
    to_port     = 5432
    protocol    = "tcp"
    cidr_blocks = ["0.0.0.0/0"]
  }

  egress {
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = ["0.0.0.0/0"]
  }

  tags = {
    Name = "RDS_SG"
  }
}
