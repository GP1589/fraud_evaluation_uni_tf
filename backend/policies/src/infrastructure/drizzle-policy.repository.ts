import { Inject, Injectable } from "@nestjs/common";
import { eq } from "drizzle-orm";
import { randomUUID } from "crypto";

import { Database } from "./db";
import { policyChunks } from "./schema";
import { FraudPolicy } from "../domain/fraud-policy";
import {
  CreatePolicyRecord,
  PolicyRepository,
} from "../domain/ports/policy-repository";
import { DATABASE } from "./database-token";

@Injectable()
export class DrizzlePolicyRepository implements PolicyRepository {
  constructor(@Inject(DATABASE) private readonly database: Database) {}

  async list(): Promise<FraudPolicy[]> {
    const rows = await this.database
      .select()
      .from(policyChunks)
      .orderBy(policyChunks.policy_id);
    const byPolicy = new Map<string, (typeof policyChunks.$inferSelect)[]>();
    for (const row of rows) {
      const list = byPolicy.get(row.policy_id) ?? [];
      list.push(row);
      byPolicy.set(row.policy_id, list);
    }
    return [...byPolicy.values()].map((chunks) => mapRow(chunks[0]));
  }

  async findById(policyId: string): Promise<FraudPolicy | null> {
    const rows = await this.database
      .select()
      .from(policyChunks)
      .where(eq(policyChunks.policy_id, policyId))
      .limit(1);
    return rows.length ? mapRow(rows[0]) : null;
  }

  async create(input: CreatePolicyRecord): Promise<FraudPolicy> {
    const rows = await this.database
      .insert(policyChunks)
      .values({
        chunk_id: `${input.policy_id}-${randomUUID().slice(0, 8)}`,
        policy_id: input.policy_id,
        version: input.version,
        content: input.rule,
      })
      .returning();
    return mapRow(rows[0]);
  }

  async update(
    policyId: string,
    updates: { rule?: string; version?: string },
  ): Promise<FraudPolicy | null> {
    const values: Partial<typeof policyChunks.$inferInsert> = {};
    if (updates.rule !== undefined) values.content = updates.rule;
    if (updates.version !== undefined) values.version = updates.version;

    if (Object.keys(values).length === 0) {
      return this.findById(policyId);
    }

    const rows = await this.database
      .update(policyChunks)
      .set(values)
      .where(eq(policyChunks.policy_id, policyId))
      .returning();
    return rows.length ? mapRow(rows[0]) : null;
  }

  async delete(policyId: string): Promise<boolean> {
    const rows = await this.database
      .delete(policyChunks)
      .where(eq(policyChunks.policy_id, policyId))
      .returning({ chunk_id: policyChunks.chunk_id });
    return rows.length > 0;
  }
}

function mapRow(
  row: typeof policyChunks.$inferSelect,
): FraudPolicy {
  return {
    id: row.chunk_id,
    policy_id: row.policy_id,
    rule: row.content,
    version: row.version,
    embedding: row.embedding ?? null,
    created_at: null,
  };
}
