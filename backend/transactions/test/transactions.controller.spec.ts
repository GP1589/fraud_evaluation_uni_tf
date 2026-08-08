import { INestApplication, ValidationPipe } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import request from "supertest";
import { describe, beforeAll, afterAll, it, expect, jest } from "@jest/globals";

import { TransactionsController } from "../src/presentation/transactions.controller";
import { CasesController } from "../src/presentation/cases.controller";
import { TransactionService } from "../src/application/transaction.service";
import {
  TRANSACTION_REPOSITORY,
  TransactionRepository,
} from "../src/domain/ports/transaction-repository";
import { EVALUATION_QUEUE } from "../src/domain/ports/evaluation-queue";
import { CaseDetail } from "../src/domain/transaction";

describe("Cases + Transactions controllers (HTTP contract)", () => {
  let app: INestApplication;
  let repository: TransactionRepository;
  const queue = { enqueue: jest.fn() };

  const tx = {
    transaction_id: "TXN-001",
    customer_id: "CUST-001",
    amount: "250.50",
    currency: "USD",
    country: "US",
    channel: "web",
    device_id: "DEV-001",
    timestamp: "2026-01-01T00:00:00.000Z",
    merchant_id: "MER-001",
    status: "PENDING_HUMAN",
  };

  const caseSummary = {
    case_id: "C-001",
    status: "PENDING_HUMAN",
    decision: "ESCALATE_TO_HUMAN",
    confidence: 0.4,
    amount: "250.50",
    customer_id: "CUST-001",
    created_at: "2026-01-01T00:00:00.000Z",
  };

  const caseDetail = {
    case_id: "C-001",
    status: "PENDING_HUMAN",
    transaction: tx,
    customer: null,
    decision: {
      decision: "ESCALATE_TO_HUMAN",
      risk_score: 0.5,
      confidence: 0.4,
      base_confidence: 0.4,
      confidence_rationale: "sin respaldo",
      scoring_version: "2026.1",
      signals: [{ code: "NO_CUSTOMER_PROFILE", description: "sin perfil", severity: "medium" }],
      citations_internal: [],
      citations_external: [],
      debate: { pro_fraud_argument: "", pro_customer_argument: "" },
      agent_route: ["transaction_context"],
      degraded_agents: [],
      explanation_customer: "",
      explanation_audit: "",
      decided_at: "2026-01-02T00:00:00.000Z",
    },
    human_resolution: null,
    created_at: "2026-01-01T00:00:00.000Z",
    updated_at: "2026-01-01T00:00:00.000Z",
  };

  beforeAll(async () => {
    repository = {
      list: jest.fn(async () => ({ total: 1, items: [tx] })),
      findById: jest.fn(async (id: string) => (id === "TXN-001" ? tx : null)),
      findCustomerBehavior: jest.fn(async () => null),
      create: jest.fn(),
      findCaseByTransactionId: jest.fn(async () => null),
      createCase: jest.fn(async () => ({
        case_id: "C-002",
        status: "RECEIVED",
        created_at: "2026-01-01T00:00:00.000Z",
      })),
      listCases: jest.fn(async () => ({ total: 1, items: [caseSummary] })),
      getCaseDetail: jest.fn(async (id: string) =>
        id === "C-001" ? caseDetail : null,
      ),
      resolveCase: jest.fn(async (id: string) =>
        id === "C-001" ? { ...caseDetail, status: "RESOLVED" } : null,
      ),
    } as TransactionRepository;

    const moduleRef = await Test.createTestingModule({
      controllers: [TransactionsController, CasesController],
      providers: [
        TransactionService,
        { provide: TRANSACTION_REPOSITORY, useValue: repository },
        { provide: EVALUATION_QUEUE, useValue: queue },
      ],
    }).compile();

    app = moduleRef.createNestApplication();
    app.setGlobalPrefix("/api/v1", { exclude: ["health", "ready"] });
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        transform: true,
        errorHttpStatusCode: 422,
        transformOptions: { enableImplicitConversion: true },
      }),
    );
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it("GET /api/v1/transactions/ returns { total, page, limit, items }", async () => {
    const res = await request(app.getHttpServer()).get("/api/v1/transactions/");
    expect(res.status).toBe(200);
    expect(res.body.total).toBe(1);
    expect(res.body.items[0]).toMatchObject({ transaction_id: "TXN-001", amount: "250.50" });
  });

  it("GET /api/v1/transactions/ returns 422 for invalid pagination", async () => {
    const res = await request(app.getHttpServer()).get("/api/v1/transactions/?page=0");
    expect(res.status).toBe(422);
  });

  it("GET /api/v1/transactions/{id} returns 404 when missing", async () => {
    const res = await request(app.getHttpServer()).get("/api/v1/transactions/UNKNOWN");
    expect(res.status).toBe(404);
  });

  it("POST /api/v1/transactions/{id}/evaluate queues an existing transaction", async () => {
    queue.enqueue.mockClear();
    const res = await request(app.getHttpServer()).post(
      "/api/v1/transactions/TXN-001/evaluate",
    );
    expect(res.status).toBe(202);
    expect(res.body).toEqual({ message: "Transaction queued for evaluation" });
    expect(queue.enqueue).toHaveBeenCalledWith("TXN-001");
  });

  it("POST /api/v1/transactions/{id}/evaluate returns 404 when missing", async () => {
    const res = await request(app.getHttpServer()).post(
      "/api/v1/transactions/UNKNOWN/evaluate",
    );
    expect(res.status).toBe(404);
    expect(queue.enqueue).not.toHaveBeenCalledWith("UNKNOWN");
  });

  it("POST /api/v1/cases returns 202 for a new case", async () => {
    queue.enqueue.mockClear();
    const res = await request(app.getHttpServer())
      .post("/api/v1/cases")
      .send({
        transaction_id: "TXN-002",
        customer_id: "CUST-002",
        amount: "300.00",
        currency: "usd",
        country: "mx",
        channel: "mobile",
        device_id: "DEV-002",
        timestamp: "2026-01-02T00:00:00.000Z",
        merchant_id: "MER-002",
      });
    expect(res.status).toBe(202);
    expect(res.body).toMatchObject({ case_id: "C-002", status: "RECEIVED", created: true });
    expect(queue.enqueue).toHaveBeenCalledWith("TXN-002");
  });

  it("POST /api/v1/cases returns 422 for invalid body", async () => {
    const res = await request(app.getHttpServer())
      .post("/api/v1/cases")
      .send({ transaction_id: "TXN-003" });
    expect(res.status).toBe(422);
  });

  it("GET /api/v1/cases?status=PENDING_HUMAN lists the HITL queue", async () => {
    const res = await request(app.getHttpServer()).get(
      "/api/v1/cases?status=PENDING_HUMAN",
    );
    expect(res.status).toBe(200);
    expect(res.body.total).toBe(1);
    expect(res.body.items[0]).toMatchObject({ case_id: "C-001", amount: "250.50" });
  });

  it("GET /api/v1/cases/{case_id} returns the detail", async () => {
    const res = await request(app.getHttpServer()).get("/api/v1/cases/C-001");
    expect(res.status).toBe(200);
    expect(res.body.decision.decision).toBe("ESCALATE_TO_HUMAN");
    expect(res.body.transaction.amount).toBe("250.50");
  });

  it("POST /api/v1/cases/{case_id}/resolution resolves a pending case", async () => {
    const res = await request(app.getHttpServer())
      .post("/api/v1/cases/C-001/resolution")
      .send({ action: "APPROVE", analyst_id: "analyst-1", notes: "ok" });
    expect(res.status).toBe(200);
    expect(res.body.status).toBe("RESOLVED");
  });

  it.each(["APPROVE", "REJECT", "BLOCK", "CHALLENGE"])(
    "POST /api/v1/cases/{case_id}/resolution accepts action %s",
    async (action) => {
      const res = await request(app.getHttpServer())
        .post("/api/v1/cases/C-001/resolution")
        .send({ action, analyst_id: "analyst-1", notes: "notas" });
      expect(res.status).toBe(200);
      expect(res.body.status).toBe("RESOLVED");
    },
  );

  it("POST /api/v1/cases/{case_id}/resolution returns 422 for an invalid action", async () => {
    const res = await request(app.getHttpServer())
      .post("/api/v1/cases/C-001/resolution")
      .send({ action: "PURGE", analyst_id: "analyst-1" });
    expect(res.status).toBe(422);
  });

  it("POST /api/v1/cases/{case_id}/resolution replaces a prior resolution on re-resolve", async () => {
    repository.resolveCase = jest.fn(async (id: string) => {
      if (id !== "C-001") return null;
      return {
        ...caseDetail,
        status: "RESOLVED",
        human_resolution: {
          action: "CHALLENGE",
          analyst_id: "analyst-2",
          notes: "re-resuelto",
          resolved_at: "2026-01-02T00:00:00.000Z",
        },
      } as unknown as CaseDetail;
    });
    const res = await request(app.getHttpServer())
      .post("/api/v1/cases/C-001/resolution")
      .send({ action: "CHALLENGE", analyst_id: "analyst-2", notes: "re-resuelto" });
    expect(res.status).toBe(200);
    expect(res.body.human_resolution).toMatchObject({ action: "CHALLENGE" });
  });

  it("POST /api/v1/cases/{case_id}/resolution returns 404 for a missing case", async () => {
    const res = await request(app.getHttpServer())
      .post("/api/v1/cases/UNKNOWN/resolution")
      .send({ action: "APPROVE", analyst_id: "analyst-1" });
    expect(res.status).toBe(404);
  });
});
