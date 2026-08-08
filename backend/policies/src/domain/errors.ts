export class PolicyNotFoundError extends Error {
  constructor(policyId: string) {
    super(`Policy ${policyId} not found`);
    this.name = "PolicyNotFoundError";
  }
}

export class PolicyAlreadyExistsError extends Error {
  constructor(policyId: string) {
    super(`Policy ${policyId} already exists`);
    this.name = "PolicyAlreadyExistsError";
  }
}
