import { IsOptional, IsString } from "class-validator";

export class CreatePolicyDto {
  @IsString()
  policy_id!: string;

  @IsString()
  rule!: string;

  @IsString()
  version!: string;
}

export class UpdatePolicyDto {
  @IsOptional()
  @IsString()
  rule?: string;

  @IsOptional()
  @IsString()
  version?: string;
}
