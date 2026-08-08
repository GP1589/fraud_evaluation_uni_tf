import { describe, expect, it, jest } from "@jest/globals";

import { TransactionService } from "../src/application/transaction.service";
import {
  TransactionRepository,
} from "../src/domain/ports/transaction-repository";
import { EvaluationQueue } from "../src/domain/ports/evaluation-queue";
import { TransactionNotFoundError } from "../src/domain/errors";

function fakeRepository(
  overrides: Partial<TransactionRepository> = {},
): TransactionRepository {
  return {
    list: jest.fn(),
    findById: jest.fn(),
    findCustomerBehavior: jest.fn(),
    create: jest.fn(),
    findCaseByTransactionId: jest.fn(),
    createCase: jest.fn(),
    listCases: jest.fn(),
    getCaseDetail: jest.fn(),
    resolveCase: jest.fn(),
    ...overrides,
  } as TransactionRepository;
}

function fakeQueue(): EvaluationQueue {
  return { enqueue: jest.fn(async () => undefined) };
}

const input = {
  transaction_id: "T1",
  customer_id: "C1",
  amount: "100.00",
  currency: "USD",
  country: "US",
  channel: "web",
  device_id: "D1",
  timestamp: new Date("2026-01-01T00:00:00.000Z"),
  merchant_id: "M1",
};

describe("TransactionService", () => {
  it("lists transactions returning total and items", async () => {
    const repository = fakeRepository({
      list: jest.fn(async () => ({ total: 3, items: [] })),
    });
    const service = new TransactionService(repository, fakeQueue());
    const result = await service.list({ page: 1, limit: 50 });
    expect(result.total).toBe(3);
    expect(result.page).toBe(1);
    expect(result.limit).toBe(50);
  });

  it("throws TransactionNotFoundError for missing transaction", async () => {
    const repository = fakeRepository({ findById: jest.fn(async () => null) });
    const service = new TransactionService(repository, fakeQueue());
    await expect(service.get("missing")).rejects.toBeInstanceOf(
      TransactionNotFoundError,
    );
  });

  it("creates a new case (202) and enqueues", async () => {
    const repository = fakeRepository({
      findCaseByTransactionId: jest.fn(async () => null),
      createCase: jest.fn(async () => ({
        case_id: "C-1",
        status: "RECEIVED" as const,
        created_at: "2026-01-01T00:00:00.000Z",
      })),
    });
    const queue = fakeQueue();
    const service = new TransactionService(repository, queue);

    const result = await service.createCase(input);

    expect(result.created).toBe(true);
    expect(result.status).toBe("RECEIVED");
    expect(queue.enqueue).toHaveBeenCalledWith("T1");
  });

  it("returns the existing case (200) without enqueuing on retry", async () => {
    const repository = fakeRepository({
      findCaseByTransactionId: jest.fn(async () => ({
        case_id: "C-1",
        transaction_id: "T1",
        status: "RECEIVED" as const,
        created_at: "2026-01-01T00:00:00.000Z",
        updated_at: "2026-01-01T00:00:00.000Z",
      })),
      createCase: jest.fn(async () => {
        throw new Error("should not be called");
      }),
    });
    const queue = fakeQueue();
    const service = new TransactionService(repository, queue);

    const result = await service.createCase(input);

    expect(result.created).toBe(false);
    expect(result.case_id).toBe("C-1");
    expect(repository.createCase).not.toHaveBeenCalled();
    expect(queue.enqueue).not.toHaveBeenCalled();
  });

  it("getCaseDetail throws not found for missing case", async () => {
    const repository = fakeRepository({ getCaseDetail: jest.fn(async () => null) });
    const service = new TransactionService(repository, fakeQueue());
    await expect(service.getCaseDetail("missing")).rejects.toBeInstanceOf(
      TransactionNotFoundError,
    );
  });

  it("reEvaluate enqueues an existing transaction", async () => {
    const repository = fakeRepository({
      findById: jest.fn(async () => ({
        transaction_id: "T1",
        customer_id: "C1",
        amount: "100.00",
        currency: "USD",
        country: "US",
        channel: "web",
        device_id: "D1",
        timestamp: "2026-01-01T00:00:00.000Z",
        merchant_id: "M1",
        status: null,
      })),
    });
    const queue = fakeQueue();
    const service = new TransactionService(repository, queue);

    const result = await service.reEvaluate("T1");

    expect(result.message).toBe("Transaction queued for evaluation");
    expect(queue.enqueue).toHaveBeenCalledWith("T1");
  });

  it("reEvaluate throws TransactionNotFoundError for missing transaction", async () => {
    const repository = fakeRepository({ findById: jest.fn(async () => null) });
    const service = new TransactionService(repository, fakeQueue());
    await expect(service.reEvaluate("missing")).rejects.toBeInstanceOf(
      TransactionNotFoundError,
    );
  });

  it.each(["APPROVE", "REJECT", "BLOCK", "CHALLENGE"] as const)(
    "resolveCase delegates action %s to the repository",
    async (action) => {
      const detail = {
        case_id: "C-1",
        status: "RESOLVED" as const,
        transaction: {
          transaction_id: "T1",
          customer_id: "C1",
          amount: "100.00",
          currency: "USD",
          country: "US",
          channel: "web",
          device_id: "D1",
          timestamp: "2026-01-01T00:00:00.000Z",
          merchant_id: "M1",
          status: "RESOLVED",
        },
        customer: null,
        decision: null,
        human_resolution: {
          action,
          analyst_id: "analyst-1",
          notes: null,
          resolved_at: "2026-01-01T00:00:00.000Z",
        },
        created_at: "2026-01-01T00:00:00.000Z",
        updated_at: "2026-01-01T00:00:00.000Z",
      };
      const repository = fakeRepository({
        resolveCase: jest.fn(async (_id: string, input: { action: string }) => {
          expect(input.action).toBe(action);
          return detail;
        }),
      });
      const service = new TransactionService(repository, fakeQueue());

      const result = await service.resolveCase("C-1", {
        action,
        analyst_id: "analyst-1",
        notes: null,
      });

      expect(result.status).toBe("RESOLVED");
      expect(result.human_resolution?.action).toBe(action);
    },
  );
});
