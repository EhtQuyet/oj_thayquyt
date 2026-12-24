import { decodeJwt } from "jose";
import { z } from "zod";

const TOKEN_URL = "https://oauth2.googleapis.com/token";
const ISSUERS = ["https://accounts.google.com", "accounts.google.com"];
const TIMEOUT_MS = 8000;

export interface GoogleIdentity {
  /** Mã cố định của tài khoản Google. */
  subject: string;
  email: string;
  name: string;
}
/** "code": mã đã dùng hoặc hết hạn, làm lại là được. "email": Google chưa xác nhận email. */
export type GoogleFailureKind = "code" | "email" | "down";
export class GoogleFailure extends Error {
  readonly kind: GoogleFailureKind;
  constructor(kind: GoogleFailureKind, detail = "") {
    super(`Google: ${kind}${detail && ` (${detail})`}`);
    this.name = "GoogleFailure";
    this.kind = kind;
  }
}

export interface GoogleClient {
  /** Đổi mã uỷ quyền lấy thông tin người vừa đăng nhập. */
  identify(input: { code: string; codeVerifier: string }): Promise<GoogleIdentity>;
}

const tokenSchema = z.object({ id_token: z.string() });
const claimsSchema = z.object({
  iss: z.string().refine((v) => ISSUERS.includes(v)),
  aud: z.string(),
  exp: z.number(),
  sub: z.string().min(1).max(255),
  email: z.email(),
  email_verified: z.boolean().default(false),
  name: z.string().default(""),
});

export function googleClient(options: {
  clientId: string;
  clientSecret: string;
  redirectUri: string;
}): GoogleClient {
  return {
    async identify({ code, codeVerifier }) {
      let res: Response;
      let reply: unknown;
      try {
        res = await fetch(TOKEN_URL, {
          method: "POST",
          signal: AbortSignal.timeout(TIMEOUT_MS),
          body: new URLSearchParams({
            grant_type: "authorization_code",
            code,
            code_verifier: codeVerifier,
            client_id: options.clientId,
            client_secret: options.clientSecret,
            redirect_uri: options.redirectUri,
          }),
        });
        reply = await res.json();
      } catch {
        throw new GoogleFailure("down");
      }
      if (!res.ok) {
        // Mã lỗi OAuth như invalid_client giúp tìm chỗ cấu hình sai; phần mô tả thì không chép.
        const error = z.object({ error: z.string().max(60) }).safeParse(reply).data?.error;
        throw new GoogleFailure(error === "invalid_grant" ? "code" : "down", error);
      }
      // Token nhận thẳng từ Google qua TLS nên không cần kiểm chữ ký (OpenID Connect Core 3.1.3.7).
      const token = tokenSchema.safeParse(reply);
      if (!token.success) throw new GoogleFailure("down", "thiếu id_token");
      let payload: unknown;
      try {
        payload = decodeJwt(token.data.id_token);
      } catch {
        throw new GoogleFailure("down", "id_token hỏng");
      }
      const claims = claimsSchema.safeParse(payload);
      if (
        !claims.success ||
        claims.data.aud !== options.clientId ||
        claims.data.exp * 1000 < Date.now()
      ) {
        throw new GoogleFailure("down", "id_token không hợp lệ");
      }
      const { sub, email, email_verified, name } = claims.data;
      if (!email_verified) throw new GoogleFailure("email");
      return { subject: sub, email, name };
    },
  };
}
