resource "aws_db_subnet_group" "this" {
  name        = "default-vpc-0acbf5510ec59b95e"
  description = "Default VPC subnet group for RDS"
  subnet_ids  = data.aws_subnets.default.ids

  tags = {
    Name        = "default-vpc-0acbf5510ec59b95e"
    Environment = var.environment
    Project     = var.project_name
  }
}

resource "aws_db_instance" "this" {
  identifier             = "database-1"
  engine                 = "postgres"
  engine_version         = "16.3"
  instance_class         = "db.t4g.micro"
  allocated_storage      = 20
  storage_type           = "gp3"
  db_name                = "iagmlops"
  username               = "iagmlops"
  password               = var.db_password
  db_subnet_group_name   = aws_db_subnet_group.this.name
  vpc_security_group_ids = [aws_security_group.default.id, aws_security_group.rds.id]
  skip_final_snapshot    = true
  publicly_accessible    = true

  tags = {
    Name        = "database-1"
    Environment = var.environment
    Project     = var.project_name
  }
}
