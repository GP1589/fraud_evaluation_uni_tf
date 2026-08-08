import { Controller, Get, Inject, ServiceUnavailableException } from "@nestjs/common";
import { sql } from "drizzle-orm";

import { DATABASE } from "../infrastructure/database-token";
import { Database } from "../infrastructure/db";

@Controller("health")
export class HealthController {
  @Get()
  health() {
    return { status: "ok" };
  }
}

@Controller("ready")
export class ReadyController {
  constructor(@Inject(DATABASE) private readonly database: Database) {}

  @Get()
  async ready() {
    try {
      await this.database.execute(sql`SELECT 1`);
      return { status: "ok" };
    } catch {
      throw new ServiceUnavailableException({ status: "unavailable" });
    }
  }
}
