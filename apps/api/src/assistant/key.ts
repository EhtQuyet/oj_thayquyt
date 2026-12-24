import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from "node:crypto";

/**
 * Khoá OpenRouter nằm trong database dưới dạng mã hoá, vì bản sao lưu và người xem database không cần
 * biết nó. Khoá mã hoá suy ra từ AUTH_TOKEN_SECRET: đổi secret đó thì phải nhập lại khoá OpenRouter.
 */
const sealingKey = (secret: string) =>
  Buffer.from(hkdfSync("sha256", secret, "", "thayquyt:assistant-key", 32));

export function sealKey(secret: string, value: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", sealingKey(secret), iv);
  const body = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), body]).toString("base64");
}

/** null khi không mở được: secret đã đổi, hoặc dữ liệu bị sửa. */
export function openKey(secret: string, sealed: string): string | null {
  try {
    const raw = Buffer.from(sealed, "base64");
    const decipher = createDecipheriv("aes-256-gcm", sealingKey(secret), raw.subarray(0, 12), {
      authTagLength: 16,
    });
    decipher.setAuthTag(raw.subarray(12, 28));
    return Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]).toString("utf8");
  } catch {
    return null;
  }
}
