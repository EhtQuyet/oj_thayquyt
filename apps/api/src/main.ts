import { GOOGLE_RETURN_PATH } from "@thayquyt/contracts";
import { connect } from "@thayquyt/db";
import { storageFromEnv } from "@thayquyt/db/storage";
import { Redis } from "ioredis";
import { createApp } from "./app.ts";
import { openRouter } from "./assistant/openrouter.ts";
import { googleClient } from "./auth/google.ts";
import { sendNextMail } from "./auth/account-mail.ts";
import { loadConfig } from "./config.ts";
import { toLogError } from "./errors.ts";
import { redisJudgeGateway } from "./judge/gateway.ts";
import { smtpMailer } from "./mailer.ts";
import { settleNextContest } from "./progress/rating.ts";
import { redisRateLimiter } from "./rate-limit.ts";

const MAIL_POLL_MS = 2000;
/** Database đang lỗi thì hỏi thưa ra để log không bị lấp. */
const MAIL_RETRY_MS = 30_000;

const RATING_POLL_MS = 60_000;

const config = loadConfig(process.env);
const { db, close } = connect(config.DATABASE_URL);
const redis = new Redis(config.REDIS_URL, { maxRetriesPerRequest: 1 });
const onError = (message: string, error: unknown) =>
  app.logger.error({ error: toLogError(error) }, message);
const judge = redisJudgeGateway(redis);
const storage = storageFromEnv(process.env);
const limiter = redisRateLimiter(redis);
const assistant = openRouter(config.OPENROUTER_BASE_URL);
const { GOOGLE_CLIENT_ID: clientId, GOOGLE_CLIENT_SECRET: clientSecret } = config;
const redirectUri = `${config.WEB_ORIGIN}${GOOGLE_RETURN_PATH}`;
const google =
  clientId && clientSecret ? googleClient({ clientId, clientSecret, redirectUri }) : null;
const app = createApp({ config, db, redis, limiter, judge, storage, assistant, google, onError });
redis.on("error", (error: Error) => onError("Mất kết nối Redis", error));

const mailer = smtpMailer(config);
let stopping = false;
let mailTimer: NodeJS.Timeout | undefined;
let mailRun = Promise.resolve();

async function drainMail() {
  let delay = MAIL_POLL_MS;
  try {
    const report = (error: unknown, id: string) => onError(`Chưa gửi được thư ${id}`, error);
    while (!stopping && (await sendNextMail(db, mailer, config.WEB_ORIGIN, report)));
  } catch (error) {
    delay = MAIL_RETRY_MS;
    onError("Không đọc được outbox", error);
  }
  if (!stopping) mailTimer = setTimeout(startDrain, delay);
}
function startDrain() {
  mailRun = drainMail();
}

let ratingTimer: NodeJS.Timeout | undefined;
let ratingRun = Promise.resolve();
async function settleRatings() {
  try {
    while (!stopping && (await settleNextContest(db)));
  } catch (error) {
    onError("Chưa tính được rating", error);
  }
  if (!stopping) ratingTimer = setTimeout(startSettle, RATING_POLL_MS);
}
function startSettle() {
  ratingRun = settleRatings();
}

async function stop() {
  if (stopping) return;
  stopping = true;
  clearTimeout(mailTimer);
  clearTimeout(ratingTimer);
  await app.stop();
  await mailRun;
  await ratingRun;
  mailer.close();
  await judge.close();
  redis.disconnect();
  await close();
}
process.on("SIGINT", () => void stop());
process.on("SIGTERM", () => void stop());

await app.start();
startDrain();
startSettle();
