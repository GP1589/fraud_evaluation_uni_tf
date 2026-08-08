import { INestApplication, ValidationPipe } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import request from "supertest";
import { describe, beforeAll, afterAll, it, expect, jest } from "@jest/globals";

import { PoliciesController } from "../src/presentation/policies.controller";
import { PolicyService } from "../src/application/policy.service";
import { POLICY_REPOSITORY, PolicyRepository } from "../src/domain/ports/policy-repository";

describe("PoliciesController (HTTP contract)", () => {
  let app: INestApplication;
  let repository: PolicyRepository;

  const policyRow = {
    id: "chunk-1",
    policy_id: "POL-001",
    rule: "amount > 1000",
    version: "1.0",
    embedding: null,
    created_at: null,
  };

  beforeAll(async () => {
    repository = {
      list: jest.fn(async () => [policyRow]),
      findById: jest.fn(async (id: string) => (id === "POL-001" ? policyRow : null)),
      create: jest.fn(async () => policyRow),
      update: jest.fn(async () => policyRow),
      delete: jest.fn(async () => true),
    };

    const moduleRef = await Test.createTestingModule({
      controllers: [PoliciesController],
      providers: [
        PolicyService,
        { provide: POLICY_REPOSITORY, useValue: repository },
      ],
    }).compile();

    app = moduleRef.createNestApplication();
    app.setGlobalPrefix("/api/v1/policies");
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

  it("GET /api/v1/policies/ returns { policies: [...] }", async () => {
    const res = await request(app.getHttpServer()).get("/api/v1/policies/");
    expect(res.status).toBe(200);
    expect(res.body.policies).toHaveLength(1);
    expect(res.body.policies[0]).toMatchObject({
      policy_id: "POL-001",
      rule: "amount > 1000",
      version: "1.0",
    });
    expect(res.body.policies[0].embedding).toBeUndefined();
  });

  it("GET /api/v1/policies/{id} returns { policy: {...} }", async () => {
    const res = await request(app.getHttpServer()).get("/api/v1/policies/POL-001");
    expect(res.status).toBe(200);
    expect(res.body.policy.policy_id).toBe("POL-001");
    expect(res.body.policy.embedding).toBeUndefined();
  });

  it("GET /api/v1/policies/{id} returns 404 when missing", async () => {
    const res = await request(app.getHttpServer()).get("/api/v1/policies/UNKNOWN");
    expect(res.status).toBe(404);
  });

  it("POST /api/v1/policies/ returns 201 with { policy: {...} }", async () => {
    const res = await request(app.getHttpServer())
      .post("/api/v1/policies/")
      .send({ policy_id: "POL-002", rule: "amount > 1000", version: "1.0" });
    expect(res.status).toBe(201);
    expect(res.body.policy.policy_id).toBe("POL-001");
    expect(res.body.policy.embedding).toBeUndefined();
  });

  it("POST /api/v1/policies/ returns 422 for invalid body", async () => {
    const res = await request(app.getHttpServer())
      .post("/api/v1/policies/")
      .send({ rule: "missing fields" });
    expect(res.status).toBe(422);
  });

  it("PUT /api/v1/policies/{id} returns 200 with { policy: {...} }", async () => {
    const res = await request(app.getHttpServer())
      .put("/api/v1/policies/POL-001")
      .send({ version: "2.0" });
    expect(res.status).toBe(200);
    expect(res.body.policy.version).toBe("1.0");
    expect(res.body.policy.embedding).toBeUndefined();
  });

  it("DELETE /api/v1/policies/{id} returns 204", async () => {
    const res = await request(app.getHttpServer()).delete("/api/v1/policies/POL-001");
    expect(res.status).toBe(204);
  });
});
