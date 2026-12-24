import { createTransport } from "nodemailer";
import type { Config } from "./config.ts";

export interface Mail {
  to: string;
  subject: string;
  text: string;
  html: string;
}
export interface Mailer {
  send(mail: Mail): Promise<void>;
  /** Thử kết nối và đăng nhập, không gửi gì. */
  verify(): Promise<void>;
  close(): void;
}

type MailConfig = Pick<Config, "SMTP_URL" | "SMTP_USER" | "SMTP_PASSWORD" | "MAIL_FROM">;

/** Tài khoản để riêng khỏi URL, vì email có dấu @ và mật khẩu có ký tự lạ rất dễ gõ sai trong URL. */
export function smtpAddress({ SMTP_URL, SMTP_USER, SMTP_PASSWORD }: MailConfig): string {
  const url = new URL(SMTP_URL);
  if (SMTP_USER) url.username = encodeURIComponent(SMTP_USER);
  // Google hiện mật khẩu ứng dụng thành bốn cụm cách nhau; dấu cách không thuộc mật khẩu.
  const isGmail = /(^|\.)gmail\.com$/.test(url.hostname);
  const password = isGmail ? SMTP_PASSWORD?.replaceAll(" ", "") : SMTP_PASSWORD;
  if (password) url.password = encodeURIComponent(password);
  // Giữ một kết nối cho cả loạt thư: đăng nhập lại từng thư dễ bị nhà cung cấp chặn.
  const pool = { pool: "true", maxConnections: "1", connectionTimeout: "15000" };
  const waits = { greetingTimeout: "15000", socketTimeout: "30000" };
  for (const [key, value] of Object.entries({ ...pool, ...waits })) {
    if (!url.searchParams.has(key)) url.searchParams.set(key, value);
  }
  return url.toString();
}

export function smtpMailer(config: MailConfig): Mailer {
  const transport = createTransport(smtpAddress(config), { from: config.MAIL_FROM });
  return {
    async send(mail) {
      await transport.sendMail(mail);
    },
    async verify() {
      await transport.verify();
    },
    close: () => transport.close(),
  };
}
