import { execFile } from "node:child_process";
import { randomBytes } from "node:crypto";
import { setTimeout as sleep } from "node:timers/promises";
import { promisify } from "node:util";
import { differences, listBackups, restoreBackup } from "../backup/backup.ts";
import { countRows, withClient } from "../backup/postgres.ts";
import { readKey } from "../backup/seal.ts";

/**
 * Diễn tập khôi phục: dựng một PostgreSQL tạm trong Docker, đổ bản sao lưu mới nhất vào,
 * so số dòng từng bảng rồi bỏ đi. Không kết nối tới database thật.
 */
const { BACKUP_DIR: dir, BACKUP_KEY } = process.env;
const [path] = process.argv[2] ? [process.argv[2]] : dir ? await listBackups(dir) : [];
if (!path) throw new Error("Không có bản sao lưu nào. Nêu tên tệp hoặc đặt BACKUP_DIR.");
const key = readKey(BACKUP_KEY);

const docker = async (...args: string[]) =>
  (await promisify(execFile)("docker", args)).stdout.trim();
const container = `thayquyt-dien-tap-${randomBytes(4).toString("hex")}`;
const password = randomBytes(16).toString("hex");
const started = Date.now();
try {
  await docker(
    ...["run", "-d", "--rm", "--name", container, "-p", "127.0.0.1::5432"],
    ...["-e", `POSTGRES_PASSWORD=${password}`, "-e", "POSTGRES_USER=dien_tap"],
    ...["--tmpfs", "/var/lib/postgresql/data", "postgres:17-alpine"],
  );
  const port = (await docker("port", container, "5432/tcp")).split(":").at(-1);
  const url = `postgres://dien_tap:${password}@127.0.0.1:${port}/dien_tap`;
  // Ảnh postgres khởi động hai lần, lần đầu chỉ nghe trong container nên phải thử từ ngoài.
  for (let tries = 0; ; tries++) {
    try {
      await withClient(url, (c) => c.query("select 1"));
      break;
    } catch (error) {
      if (tries >= 60) throw error;
      await sleep(500);
    }
  }
  const from = Date.now();
  const manifest = await restoreBackup(path, { url, container }, key);
  const seconds = (Date.now() - from) / 1000;
  const actual = await withClient(url, countRows);
  const wrong = differences(manifest, actual);
  if (wrong.length > 0) throw new Error(`Không khớp:\n${wrong.join("\n")}`);
  console.log(`Tệp: ${path}`);
  console.log(`Sao lưu lúc: ${manifest.createdAt}`);
  console.log(`Khớp cả ${Object.keys(actual).length} bảng.`);
  console.log(
    `Khôi phục mất ${seconds.toFixed(1)} giây, cả buổi diễn tập mất ${((Date.now() - started) / 1000).toFixed(1)} giây.`,
  );
} finally {
  await docker("rm", "-f", container).catch(() => undefined);
}
