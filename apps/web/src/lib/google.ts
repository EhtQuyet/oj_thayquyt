import { GOOGLE_RETURN_PATH } from "@thayquyt/contracts";
import { z } from "zod";

const KEY = "tq-google";
const pendingSchema = z.object({
  state: z.string(),
  codeVerifier: z.string(),
  from: z.string().optional(),
});

const base64Url = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replace(/=+$/, "");
const random = () => base64Url(crypto.getRandomValues(new Uint8Array(32)));

/** Địa chỉ trang đăng nhập của Google. Mã kiểm tra (state, PKCE) giữ ở tab này để đối chiếu lúc quay về. */
export async function googleUrl(clientId: string, from?: string): Promise<string> {
  const state = random();
  const codeVerifier = random();
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(codeVerifier));
  sessionStorage.setItem(KEY, JSON.stringify({ state, codeVerifier, from }));
  return `https://accounts.google.com/o/oauth2/v2/auth?${new URLSearchParams({
    client_id: clientId,
    redirect_uri: `${location.origin}${GOOGLE_RETURN_PATH}`,
    response_type: "code",
    scope: "openid email profile",
    state,
    code_challenge: base64Url(new Uint8Array(digest)),
    code_challenge_method: "S256",
    // Máy ở phòng tin học nhiều em dùng chung: luôn hỏi tài khoản nào.
    prompt: "select_account",
  })}`;
}

/** Kết quả Google đưa về. Mỗi lượt chỉ dùng một lần; null khi không khớp lượt đã mở ở tab này. */
export function takeGoogleReply(search: string) {
  let pending;
  try {
    pending = pendingSchema.safeParse(JSON.parse(sessionStorage.getItem(KEY) ?? "null")).data;
  } catch {
    pending = undefined;
  }
  sessionStorage.removeItem(KEY);
  const params = new URLSearchParams(search);
  const code = params.get("code");
  if (!pending || !code || params.get("state") !== pending.state) return null;
  return { code, codeVerifier: pending.codeVerifier, from: pending.from };
}
