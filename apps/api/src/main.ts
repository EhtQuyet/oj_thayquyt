import { connect } from "@thayquyt/db";
import { Redis } from "ioredis";
import { createApp } from "./app.ts";
import { loadConfig } from "./config.ts";

const config = loadConfig(process.env);
const { db, close } = connect(config.DATABASE_URL);
const redis = new Redis(config.REDIS_URL, { maxRetriesPerRequest: 1 });
const app = createApp({ config, db, redis });
redis.on("error", (err: Error) => app.logger.error({ err }, "Mất kết nối Redis"));

let stopping = false;
async function stop() {
  if (stopping) return;
  stopping = true;
  await app.stop();
  redis.disconnect();
  await close();
}
process.on("SIGINT", () => void stop());
process.on("SIGTERM", () => void stop());

await app.start();
