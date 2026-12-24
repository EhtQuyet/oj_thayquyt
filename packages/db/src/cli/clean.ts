import { cleanExpired, KEEP_DAYS, markUnusedFiles, purgeFiles } from "../clean.ts";
import { connect } from "../client.ts";
import { storageFromEnv } from "../storage.ts";
import { databaseUrl } from "./env.ts";

const { db, close } = connect(databaseUrl());
try {
  const { sessions, links, mails } = await cleanExpired(db);
  console.log(
    `Đã xoá ${sessions} phiên đăng nhập, ${links} liên kết đặt lại mật khẩu, ${mails} thư đã gửi, đều quá ${KEEP_DAYS} ngày.`,
  );
  const storage = storageFromEnv(process.env);
  if (storage) {
    await markUnusedFiles(db);
    console.log(`Đã xoá ${await purgeFiles(db, storage)} tệp không còn bài nào dùng.`);
  }
} finally {
  await close();
}
