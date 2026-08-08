export interface DeploymentSecrets {
  db_password: string;
  gemini_api_key: string;
  opencode_api_key: string;
  langsmith_api_key: string;
}

export async function getSecrets(): Promise<DeploymentSecrets> {
  const arn = process.env.SECRETS_MANAGER_ARN;
  if (!arn) {
    return {
      db_password: process.env.DB_PASSWORD ?? "",
      gemini_api_key: process.env.GEMINI_API_KEY ?? "",
      opencode_api_key:
        process.env.OPENCODE_API_KEY ?? process.env.OPENAI_API_KEY ?? "",
      langsmith_api_key: process.env.LANGSMITH_API_KEY ?? "",
    };
  }

  const url = `http://localhost:2773/secretsmanager/get?secretId=${encodeURIComponent(arn)}`;
  const res = await fetch(url, {
    signal: AbortSignal.timeout(3000),
    headers: {
      "X-Aws-Parameters-Secrets-Token": process.env.AWS_SESSION_TOKEN ?? "",
    },
  });
  if (!res.ok) {
    throw new Error(`Failed to read secret: ${res.status} ${res.statusText}`);
  }
  const payload = (await res.json()) as { SecretString: string };
  return JSON.parse(payload.SecretString) as DeploymentSecrets;
}
