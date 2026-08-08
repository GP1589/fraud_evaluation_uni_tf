import { Type } from "class-transformer";
import {
  IsDateString,
  IsIn,
  IsNumber,
  IsOptional,
  IsString,
  Length,
  Matches,
  Max,
  Min,
} from "class-validator";

const CHANNELS = ["web", "mobile"] as const;
const ACTIONS = ["APPROVE", "REJECT", "BLOCK", "CHALLENGE"] as const;

export class CreateCaseDto {
  @IsString()
  @Length(1)
  transaction_id!: string;

  @IsString()
  @Length(1)
  customer_id!: string;

  @IsString()
  @Matches(/^\d+(\.\d{1,2})?$/, { message: "amount must be a decimal string" })
  amount!: string;

  @IsString()
  @Length(3, 3)
  currency!: string;

  @IsString()
  @Length(2, 2)
  country!: string;

  @IsIn(CHANNELS)
  channel!: string;

  @IsString()
  @Length(1)
  device_id!: string;

  @IsDateString()
  timestamp!: string;

  @IsString()
  @Length(1)
  merchant_id!: string;
}

export class ListCasesQuery {
  @IsOptional()
  @IsIn([
    "RECEIVED",
    "ANALYZING",
    "DECIDED",
    "PENDING_HUMAN",
    "RESOLVED",
    "FAILED",
  ])
  status?: string;

  @IsOptional()
  @Type(() => Number)
  @Min(1)
  @Max(200)
  limit?: number;

  @IsOptional()
  @Type(() => Number)
  @Min(0)
  offset?: number;
}

export class ResolutionDto {
  @IsIn(ACTIONS)
  action!: string;

  @IsString()
  @Length(1)
  analyst_id!: string;

  @IsOptional()
  @IsString()
  notes?: string | null;
}

export class ListTransactionsQuery {
  @IsOptional()
  @IsString()
  status?: string;

  @IsOptional()
  @IsString()
  customer_id?: string;

  @IsOptional()
  @Type(() => Number)
  @Min(1)
  page?: number;

  @IsOptional()
  @Type(() => Number)
  @Min(1)
  @Max(200)
  limit?: number;
}
