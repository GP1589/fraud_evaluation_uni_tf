import { FraudPolicy } from "../domain/fraud-policy";

export interface PolicyResponse {
  id: string;
  policy_id: string;
  rule: string | null;
  version: string | null;
  created_at: string | null;
}

export function toPolicyResponse(policy: FraudPolicy): PolicyResponse {
  return {
    id: policy.id,
    policy_id: policy.policy_id,
    rule: policy.rule,
    version: policy.version,
    created_at: toIso(policy.created_at),
  };
}

export function toIso(date: Date | null): string | null {
  return date ? date.toISOString() : null;
}
