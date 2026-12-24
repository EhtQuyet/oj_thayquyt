/** Thử cấu hình SMTP: pnpm mail:thu <email nhận>. */
import { loadConfig } from "./config.ts";
import { writeMail } from "./mail-layout.ts";
import { smtpMailer } from "./mailer.ts";

const HINTS: Record<string, string> = {
  EAUTH:
    "Máy chủ thư từ chối đăng nhập. Gmail cần mật khẩu ứng dụng, không dùng mật khẩu thường của tài khoản.",
  EDNS: "Không tìm thấy máy chủ thư. Kiểm tra tên máy trong SMTP_URL.",
  ESOCKET: "Không nối được tới máy chủ thư. Kiểm tra cổng, smtp:// hay smtps://, và tường lửa.",
  ECONNECTION: "Không nối được tới máy chủ thư. Kiểm tra tên máy và cổng trong SMTP_URL.",
  ETIMEDOUT: "Máy chủ thư không trả lời. Kiểm tra cổng và tường lửa.",
};

const to = process.argv[2] ?? "";
if (!to.includes("@")) {
  console.error("Cách dùng: pnpm mail:thu <email nhận>");
  process.exit(1);
}
const config = loadConfig(process.env);
const mailer = smtpMailer(config);
try {
  await mailer.verify();
  await mailer.send(
    writeMail({
      to,
      subject: "Thư thử từ ThayQuyt",
      hello: "Chào bạn,",
      lines: ["Nhận được thư này nghĩa là ThayQuyt đã gửi được email."],
      button: { label: "Mở ThayQuyt", url: config.WEB_ORIGIN },
      note: "Thư này do người quản trị gửi bằng lệnh pnpm mail:thu.",
    }),
  );
  console.log(
    `Đã gửi thư thử qua ${new URL(config.SMTP_URL).host}. Không thấy thì xem mục Thư rác.`,
  );
} catch (error) {
  const { code = "", message = "" } = error as { code?: string; message?: string };
  console.error(`Chưa gửi được (${code || "không rõ mã"}). ${HINTS[code] ?? message}`);
  process.exitCode = 1;
} finally {
  mailer.close();
}
