import { describe, expect, it, jest } from "@jest/globals";

import { PolicyService } from "../src/application/policy.service";
import { POLICY_REPOSITORY, PolicyRepository } from "../src/domain/ports/policy-repository";
import {
  PolicyAlreadyExistsError,
  PolicyNotFoundError,
} from "../src/domain/errors";

function fakeRepository(overrides: Partial<PolicyRepository> = {}): PolicyRepository {
  return {
    list: jest.fn(),
    findById: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
    ...overrides,
  } as PolicyRepository;
}

describe("PolicyService", () => {
  it("lists all policies", async () => {
    const repository = fakeRepository({ list: jest.fn(async () => []) });
    const service = new PolicyService(repository);
    await expect(service.list()).resolves.toEqual([]);
    expect(repository.list).toHaveBeenCalled();
  });

  it("returns a policy by id", async () => {
    const policy = {
      id: "chunk-1",
      policy_id: "p1",
      rule: "rule",
      version: "v1",
      embedding: [0.1],
      created_at: null,
    };
    const repository = fakeRepository({ findById: jest.fn(async () => policy) });
    const service = new PolicyService(repository);
    await expect(service.get("p1")).resolves.toEqual(policy);
  });

  it("throws PolicyNotFoundError when policy does not exist", async () => {
    const repository = fakeRepository({ findById: jest.fn(async () => null) });
    const service = new PolicyService(repository);
    await expect(service.get("missing")).rejects.toBeInstanceOf(PolicyNotFoundError);
    await expect(service.update("missing", {})).rejects.toBeInstanceOf(PolicyNotFoundError);
    await expect(service.delete("missing")).rejects.toBeInstanceOf(PolicyNotFoundError);
  });

  it("creates a policy without generating embeddings (RAG lives in the engine)", async () => {
    const created = {
      id: "chunk-2",
      policy_id: "p2",
      rule: "some rule",
      version: "v1",
      embedding: null,
      created_at: null,
    };
    const repository = fakeRepository({
      findById: jest.fn(async () => null),
      create: jest.fn(async () => created),
    });
    const service = new PolicyService(repository);
    const result = await service.create({ policy_id: "p2", rule: "some rule", version: "v1" });
    expect(repository.create).toHaveBeenCalledWith({
      policy_id: "p2",
      rule: "some rule",
      version: "v1",
    });
    expect(result).toEqual(created);
  });

  it("rejects creating a duplicate policy", async () => {
    const repository = fakeRepository({
      findById: jest.fn(async () => ({
        id: "chunk-1",
        policy_id: "p1",
        rule: "r",
        version: "v",
        embedding: null,
        created_at: null,
      })),
    });
    const service = new PolicyService(repository);
    await expect(
      service.create({ policy_id: "p1", rule: "r", version: "v" }),
    ).rejects.toBeInstanceOf(PolicyAlreadyExistsError);
  });

  it("updates rule and version", async () => {
    const updated = {
      id: "chunk-1",
      policy_id: "p1",
      rule: "new rule",
      version: "v1",
      embedding: null,
      created_at: null,
    };
    const repository = fakeRepository({
      findById: jest.fn(async () => ({
        id: "chunk-1",
        policy_id: "p1",
        rule: "old",
        version: "v1",
        embedding: null,
        created_at: null,
      })),
      update: jest.fn(async () => updated),
    });
    const service = new PolicyService(repository);
    const result = await service.update("p1", { rule: "new rule" });
    expect(repository.update).toHaveBeenCalledWith("p1", { rule: "new rule" });
    expect(result).toEqual(updated);
  });
});
