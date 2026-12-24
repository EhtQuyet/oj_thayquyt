import { randomBytes } from "node:crypto";
import { createBackup, pruneBackups } from "../backup/backup.ts";
import { readKey } from "../backup/seal.ts";

const env = process.env;
if (process.argv[2] === "key") {
  console.log(randomBytes(32).toString("base64"));
} else {
  const { DATABASE_URL: url, BACKUP_DIR: dir, BACKUP_PG_CONTAINER: container } = env;
  if (!url || !dir) throw new Error("Thiếu DATABASE_URL hoặc BACKUP_DIR");
  const key = readKey(env.BACKUP_KEY);
  const keep = Number(env.BACKUP_KEEP ?? 14);
  if (!Number.isInteger(keep) || keep < 1) throw new Error("BACKUP_KEEP phải là số từ 1");
  const { path, size, rows } = await createBackup({ url, container }, dir, key);
  const total = Object.values(rows).reduce((sum, n) => sum + n, 0);
  console.log(
    `Đã sao lưu ${Object.keys(rows).length} bảng, ${total} dòng, ${(size / 1024 / 1024).toFixed(1)} MB: ${path}`,
  );
  const removed = await pruneBackups(dir, keep);
  if (removed.length > 0) console.log(`Đã xoá ${removed.length} bản cũ, giữ ${keep} bản mới nhất.`);
}
