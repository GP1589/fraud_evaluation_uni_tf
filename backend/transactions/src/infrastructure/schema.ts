import {
  boolean,
  date,
  integer,
  jsonb,
  numeric,
  pgTable,
  serial,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";

// Esquema del motor (`fraud`, gobernado por Alembic). El backend SOLO lee y
// escribe estas tablas; no genera migraciones propias (D1/D5).

export const transactions = pgTable("transactions", {
  transaction_id: text("transaction_id").primaryKey(),
  customer_id: text("customer_id").notNull(),
  amount: numeric("amount").notNull(),
  currency: text("currency").notNull(),
  country: text("country").notNull(),
  channel: text("channel").notNull(),
  device_id: text("device_id").notNull(),
  timestamp: timestamp("timestamp", { withTimezone: true }).notNull(),
  merchant_id: text("merchant_id").notNull(),
});

export const customerBehaviors = pgTable("customer_behaviors", {
  customer_id: text("customer_id").primaryKey(),
  usual_amount_avg: numeric("usual_amount_avg").notNull(),
  usual_hour_start: integer("usual_hour_start").notNull(),
  usual_hour_end: integer("usual_hour_end").notNull(),
  usual_countries: text("usual_countries").array(),
  usual_devices: text("usual_devices").array(),
  usual_channel: text("usual_channel").notNull(),
  account_creation_date: date("account_creation_date").notNull(),
  last_profile_update: timestamp("last_profile_update", {
    withTimezone: true,
  }).notNull(),
  daily_limit: numeric("daily_limit").notNull(),
  currency: text("currency").notNull(),
  timezone: text("timezone").notNull(),
  segment: text("segment").notNull(),
});

export const cases = pgTable("cases", {
  case_id: uuid("case_id").primaryKey(),
  transaction_id: text("transaction_id").notNull().unique(),
  status: text("status").notNull(),
  customer_snapshot: jsonb("customer_snapshot"),
  created_at: timestamp("created_at", { withTimezone: true }),
  updated_at: timestamp("updated_at", { withTimezone: true }),
});

export const decisions = pgTable("decisions", {
  case_id: uuid("case_id").primaryKey(),
  decision: text("decision").notNull(),
  confidence: numeric("confidence").notNull(),
  risk_score: numeric("risk_score"),
  base_confidence: numeric("base_confidence"),
  confidence_rationale: text("confidence_rationale"),
  scoring_version: text("scoring_version"),
  citations_internal: jsonb("citations_internal").notNull(),
  citations_external: jsonb("citations_external").notNull(),
  debate_pro_fraud: text("debate_pro_fraud").notNull(),
  debate_pro_customer: text("debate_pro_customer").notNull(),
  agent_route: text("agent_route").array().notNull(),
  explanation_customer: text("explanation_customer").notNull(),
  explanation_audit: text("explanation_audit").notNull(),
  decided_at: timestamp("decided_at", { withTimezone: true }),
});

export const signals = pgTable("signals", {
  id: serial("id").primaryKey(),
  case_id: uuid("case_id").notNull(),
  code: text("code").notNull(),
  description: text("description").notNull(),
  severity: text("severity").notNull(),
});

export const agentErrors = pgTable("agent_errors", {
  id: serial("id").primaryKey(),
  case_id: uuid("case_id").notNull(),
  agent: text("agent").notNull(),
  error_type: text("error_type").notNull(),
  message: text("message").notNull(),
  occurred_at: timestamp("occurred_at", { withTimezone: true }).notNull(),
});

export const humanResolutions = pgTable("human_resolutions", {
  case_id: uuid("case_id").primaryKey(),
  action: text("action").notNull(),
  analyst_id: text("analyst_id").notNull(),
  notes: text("notes"),
  resolved_at: timestamp("resolved_at", { withTimezone: true }),
});

export const merchantBlacklist = pgTable("merchant_blacklist", {
  merchant_id: text("merchant_id").primaryKey(),
  active: boolean("active").notNull().default(true),
  reason: text("reason").notNull(),
  added_by: text("added_by").notNull(),
  added_at: timestamp("added_at", { withTimezone: true }),
});
