import { Inject, Injectable } from "@nestjs/common";

import { FraudPolicy, FraudPolicyInput } from "../domain/fraud-policy";
import {
  POLICY_REPOSITORY,
  PolicyRepository,
} from "../domain/ports/policy-repository";
import {
  PolicyAlreadyExistsError,
  PolicyNotFoundError,
} from "../domain/errors";

@Injectable()
export class PolicyService {
  constructor(
    @Inject(POLICY_REPOSITORY) private readonly repository: PolicyRepository,
  ) {}

  async list(): Promise<FraudPolicy[]> {
    return this.repository.list();
  }

  async get(policyId: string): Promise<FraudPolicy> {
    const policy = await this.repository.findById(policyId);
    if (!policy) throw new PolicyNotFoundError(policyId);
    return policy;
  }

  async create(input: FraudPolicyInput): Promise<FraudPolicy> {
    const existing = await this.repository.findById(input.policy_id);
    if (existing) throw new PolicyAlreadyExistsError(input.policy_id);

    return this.repository.create({
      policy_id: input.policy_id,
      rule: input.rule,
      version: input.version,
    });
  }

  async update(
    policyId: string,
    updates: { rule?: string; version?: string },
  ): Promise<FraudPolicy> {
    const existing = await this.repository.findById(policyId);
    if (!existing) throw new PolicyNotFoundError(policyId);

    const updated = await this.repository.update(policyId, updates);
    if (!updated) throw new PolicyNotFoundError(policyId);
    return updated;
  }

  async delete(policyId: string): Promise<void> {
    const deleted = await this.repository.delete(policyId);
    if (!deleted) throw new PolicyNotFoundError(policyId);
  }
}
