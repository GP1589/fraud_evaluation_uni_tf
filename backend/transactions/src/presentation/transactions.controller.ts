import {
  Controller,
  Get,
  HttpCode,
  HttpException,
  HttpStatus,
  Inject,
  Param,
  Post,
  Query,
} from "@nestjs/common";

import { ListTransactionsQuery } from "../application/dto";
import { TransactionService } from "../application/transaction.service";
import { TransactionNotFoundError } from "../domain/errors";
import {
  toCustomerBehaviorResponse,
  toTransactionResponse,
} from "./mappers";

@Controller("transactions")
export class TransactionsController {
  constructor(
    @Inject(TransactionService)
    private readonly transactionService: TransactionService,
  ) {}

  @Get()
  async list(@Query() query: ListTransactionsQuery) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 50;
    const result = await this.transactionService.list({
      status: query.status,
      customer_id: query.customer_id,
      page,
      limit,
    });
    return {
      total: result.total,
      page,
      limit,
      items: result.items.map(toTransactionResponse),
    };
  }

  @Get(":transaction_id")
  async get(@Param("transaction_id") transactionId: string) {
    try {
      const { transaction, customer } = await this.transactionService.get(
        transactionId,
      );
      return {
        transaction: toTransactionResponse(transaction),
        customer: customer ? toCustomerBehaviorResponse(customer) : null,
      };
    } catch (error) {
      if (error instanceof TransactionNotFoundError) {
        throw new HttpException("Transaction not found", HttpStatus.NOT_FOUND);
      }
      throw error;
    }
  }

  @Post(":transaction_id/evaluate")
  @HttpCode(HttpStatus.ACCEPTED)
  async reEvaluate(@Param("transaction_id") transactionId: string) {
    try {
      return await this.transactionService.reEvaluate(transactionId);
    } catch (error) {
      if (error instanceof TransactionNotFoundError) {
        throw new HttpException("Transaction not found", HttpStatus.NOT_FOUND);
      }
      throw error;
    }
  }
}
