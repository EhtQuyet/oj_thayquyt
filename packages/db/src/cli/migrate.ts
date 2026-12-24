import { migrateDatabase } from "../migrate.ts";
import { databaseUrl } from "./env.ts";

await migrateDatabase(databaseUrl());
console.log("Migration xong.");
