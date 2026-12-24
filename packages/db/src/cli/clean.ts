import { cleanExpired, KEEP_DAYS } from "../clean.ts";
import { connect } from "../client.ts";
import { databaseUrl } from "./env.ts";

const { db, close } = connect(databaseUrl());
try {
  const { sessions, links, mails } = await cleanExpired(db);
  console.log(
    `Đã xoá ${sessions} phiên đăng nhập, ${links} liên kết đặt lại mật khẩu, ${mails} thư đã gửi, đều quá ${KEEP_DAYS} ngày.`,
  );
} finally {
  await close();
}
