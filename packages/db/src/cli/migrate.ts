import { fileURLToPath } from "node:url";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Pool } from "pg";
import { databaseUrl } from "./env.ts";

const pool = new Pool({ connectionString: databaseUrl() });
try {
  await migrate(drizzle(pool), {
    migrationsFolder: fileURLToPath(new URL("../../migrations", import.meta.url)),
  });
  console.log("Migration xong.");
} finally {
  await pool.end();
}
