import { drizzle } from "drizzle-orm/node-postgres";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import { Pool } from "pg";
import * as schema from "./schema.ts";

/** Kiểu chung cho PostgreSQL thật và PGlite trong test. */
export type Database = PgDatabase<PgQueryResultHKT, typeof schema>;

export function connect(connectionString: string): { db: Database; close: () => Promise<void> } {
  const pool = new Pool({
    connectionString,
    max: 10,
    connectionTimeoutMillis: 5000,
    // Truy vấn ở đây đều ngắn: biên dịch JIT có khi mất nửa giây, lâu hơn cả lúc chạy.
    options: "-c jit=off",
  });
  // Kết nối rảnh bị ngắt không được làm sập tiến trình; truy vấn sau sẽ báo lỗi hoặc nối lại.
  pool.on("error", () => undefined);
  return { db: drizzle(pool, { schema }), close: () => pool.end() };
}
