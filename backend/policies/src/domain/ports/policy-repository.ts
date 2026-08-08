import { FraudPolicy } from "../fraud-policy";

export const POLICY_REPOSITORY = Symbol("POLICY_REPOSITORY");

export interface CreatePolicyRecord {
  policy_id: string;
  rule: string;
  version: string;
}

export interface PolicyRepository {
  list(): Promise<FraudPolicy[]>;
  findById(policyId: string): Promise<FraudPolicy | null>;
  create(input: CreatePolicyRecord): Promise<FraudPolicy>;
  update(
    policyId: string,
    updates: { rule?: string; version?: string },
  ): Promise<FraudPolicy | null>;
  delete(policyId: string): Promise<boolean>;
}
