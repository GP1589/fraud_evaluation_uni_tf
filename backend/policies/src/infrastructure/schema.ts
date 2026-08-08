import {
  customType,
  jsonb,
  pgTable,
  text,
} from "drizzle-orm/pg-core";

// Corpus del RAG del motor (`fraud`, tabla `policy_chunks`, gobernada por
// Alembic). El backend hace CRUD del catálogo; los embeddings los produce el
// motor (`scripts/index_policies.py`), no este servicio (D5).

const vector3072 = customType<{ data: number[] | null; driverData: string }>({
  dataType() {
    return "vector(3072)";
  },
  toDriver(value: number[] | null): string {
    return value ? `[${value.join(",")}]` : "NULL";
  },
  fromDriver(value: string): number[] | null {
    const cleaned = value.replace(/^\[/, "").replace(/\]$/, "");
    if (cleaned.trim() === "") return null;
    return cleaned.split(",").map((n) => Number(n.trim()));
  },
});

export const policyChunks = pgTable("policy_chunks", {
  chunk_id: text("chunk_id").primaryKey(),
  policy_id: text("policy_id").notNull(),
  version: text("version").notNull(),
  content: text("content").notNull(),
  embedding: vector3072("embedding"),
  chunk_metadata: jsonb("metadata"),
});
