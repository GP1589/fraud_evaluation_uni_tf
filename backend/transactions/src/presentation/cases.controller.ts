import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpException,
  HttpStatus,
  Inject,
  Param,
  Post,
  Query,
  Res,
} from "@nestjs/common";
import { Response } from "express";

import { CreateCaseDto, ListCasesQuery, ResolutionDto } from "../application/dto";
import { TransactionService } from "../application/transaction.service";
import { TransactionNotFoundError } from "../domain/errors";
import {
  toCaseCreatedResponse,
  toCaseDetailResponse,
  toCaseSummaryResponse,
} from "./mappers";
import { CaseNotPendingError } from "../infrastructure/drizzle-transaction.repository";

@Controller("cases")
export class CasesController {
  constructor(
    @Inject(TransactionService) private readonly transactionService: TransactionService,
  ) {}

  @Post()
  async create(@Body() dto: CreateCaseDto, @Res({ passthrough: true }) res: Response) {
    const result = await this.transactionService.createCase({
      transaction_id: dto.transaction_id,
      customer_id: dto.customer_id,
      amount: dto.amount,
      currency: dto.currency.toUpperCase(),
      country: dto.country.toUpperCase(),
      channel: dto.channel,
      device_id: dto.device_id,
      timestamp: new Date(dto.timestamp),
      merchant_id: dto.merchant_id,
    });
    res.status(result.created ? HttpStatus.ACCEPTED : HttpStatus.OK);
    return {
      ...toCaseCreatedResponse({
        case_id: result.case_id,
        status: result.status,
        created_at: result.created_at,
      }),
      created: result.created,
    };
  }

  @Get()
  async list(@Query() query: ListCasesQuery) {
    const limit = query.limit ?? 50;
    const offset = query.offset ?? 0;
    const result = await this.transactionService.listCases({
      status: query.status,
      limit,
      offset,
    });
    return {
      total: result.total,
      limit,
      offset,
      items: result.items.map(toCaseSummaryResponse),
    };
  }

  @Get(":case_id")
  async get(@Param("case_id") caseId: string) {
    try {
      const detail = await this.transactionService.getCaseDetail(caseId);
      return toCaseDetailResponse(detail);
    } catch (error) {
      if (error instanceof TransactionNotFoundError) {
        throw new HttpException("Case not found", HttpStatus.NOT_FOUND);
      }
      throw error;
    }
  }

  @Post(":case_id/resolution")
  @HttpCode(HttpStatus.OK)
  async resolve(@Param("case_id") caseId: string, @Body() dto: ResolutionDto) {
    try {
      const detail = await this.transactionService.resolveCase(caseId, {
        action: dto.action as "APPROVE" | "REJECT" | "BLOCK" | "CHALLENGE",
        analyst_id: dto.analyst_id,
        notes: dto.notes ?? null,
      });
      return toCaseDetailResponse(detail);
    } catch (error) {
      if (error instanceof TransactionNotFoundError) {
        throw new HttpException("Case not found", HttpStatus.NOT_FOUND);
      }
      if (error instanceof CaseNotPendingError) {
        throw new HttpException(error.message, HttpStatus.BAD_REQUEST);
      }
      throw error;
    }
  }

  @Post(":case_id/evaluate")
  @HttpCode(HttpStatus.ACCEPTED)
  async reEvaluate(@Param("case_id") caseId: string) {
    try {
      const result = await this.transactionService.reEvaluateCase(caseId);
      return result;
    } catch (error) {
      if (error instanceof TransactionNotFoundError) {
        throw new HttpException("Case not found", HttpStatus.NOT_FOUND);
      }
      throw error;
    }
  }
}
