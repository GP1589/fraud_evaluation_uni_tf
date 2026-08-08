export interface FraudPolicy {
  id: string; // chunk_id
  policy_id: string;
  rule: string | null; // content del chunk
  version: string | null;
  embedding: number[] | null;
  created_at: null;
}

export interface FraudPolicyInput {
  policy_id: string;
  rule: string;
  version: string;
}
