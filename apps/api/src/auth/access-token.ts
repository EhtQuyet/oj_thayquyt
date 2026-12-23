import { jwtVerify, SignJWT } from "jose";

export const ACCESS_TOKEN_TTL_SECONDS = 15 * 60;
const ISSUER = "thayquyt-api";

export interface AccessClaims {
  userId: string;
  sessionId: string;
}

export function accessTokens(secret: string) {
  const key = new TextEncoder().encode(secret);
  return {
    sign: ({ userId, sessionId }: AccessClaims) =>
      new SignJWT({ sid: sessionId })
        .setProtectedHeader({ alg: "HS256" })
        .setIssuer(ISSUER)
        .setAudience(ISSUER)
        .setSubject(userId)
        .setIssuedAt()
        .setExpirationTime(`${ACCESS_TOKEN_TTL_SECONDS}s`)
        .sign(key),
    async verify(token: string): Promise<AccessClaims | null> {
      try {
        const { payload } = await jwtVerify(token, key, {
          algorithms: ["HS256"],
          issuer: ISSUER,
          audience: ISSUER,
        });
        const { sub, sid } = payload;
        return sub && typeof sid === "string" ? { userId: sub, sessionId: sid } : null;
      } catch {
        return null;
      }
    },
  };
}
