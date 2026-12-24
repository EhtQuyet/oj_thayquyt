import { differences, restoreBackup } from "../backup/backup.ts";
import { countRows, withClient } from "../backup/postgres.ts";
import { readKey } from "../backup/seal.ts";

// Không đọc DATABASE_URL: database đích phải được nêu riêng, để không bao giờ khôi phục nhầm chỗ.
const [path] = process.argv.slice(2);
const { RESTORE_DATABASE_URL: url, BACKUP_PG_CONTAINER: container } = process.env;
if (!path || !url) {
  throw new Error("Cách dùng: RESTORE_DATABASE_URL=<database trống> pnpm db:restore <tệp>");
}
const manifest = await restoreBackup(path, { url, container }, readKey(process.env.BACKUP_KEY));
const wrong = differences(manifest, await withClient(url, countRows));
if (wrong.length > 0) throw new Error(`Khôi phục xong nhưng không khớp:\n${wrong.join("\n")}`);
console.log(`Đã khôi phục bản lúc ${manifest.createdAt}. Số dòng mọi bảng đều khớp.`);
