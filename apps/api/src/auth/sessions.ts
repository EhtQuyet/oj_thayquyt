import type { RoleCode } from "@thayquyt/contracts";
import { type Database, schema } from "@thayquyt/db";
import { and, eq, gt, isNull } from "drizzle-orm";
import { hashToken, newToken } from "./crypto.ts";

const { refreshSessions, roles, userRoles, users } = schema;

export const REFRESH_TTL_SECONDS = 30 * 24 * 60 * 60;
/** Hai tab cùng làm mới một lúc là bình thường, không coi là token bị đánh cắp. */
const ROTATION_GRACE_MS = 10_000;

export interface AuthUser {
  id: string;
  roles: RoleCode[];
  /** Đang dùng mật khẩu người khác cấp. */
  mustChangePassword?: boolean;
}

export async function createSession(db: Database, userId: string) {
  const refreshToken = newToken();
  const [session] = await db
    .insert(refreshSessions)
    .values({
      userId,
      tokenHash: hashToken(refreshToken),
      expiresAt: new Date(Date.now() + REFRESH_TTL_SECONDS * 1000),
    })
    .returning({ id: refreshSessions.id });
  if (!session) throw new Error("Không tạo được phiên");
  return { sessionId: session.id, userId, refreshToken };
}

/** Đổi refresh token cũ lấy token mới. Dùng lại token đã đổi thì cả phiên bị thu hồi. */
export async function rotateSession(
  db: Database,
  refreshToken: string,
): Promise<{ sessionId: string; userId: string; refreshToken: string | null } | null> {
  const presented = hashToken(refreshToken);
  const next = newToken();
  const now = new Date();
  const usable = and(isNull(refreshSessions.revokedAt), gt(refreshSessions.expiresAt, now));

  const [rotated] = await db
    .update(refreshSessions)
    .set({ tokenHash: hashToken(next), previousTokenHash: presented, rotatedAt: now })
    .where(and(eq(refreshSessions.tokenHash, presented), usable))
    .returning({ sessionId: refreshSessions.id, userId: refreshSessions.userId });
  if (rotated) return { ...rotated, refreshToken: next };

  const [reused] = await db
    .select()
    .from(refreshSessions)
    .where(and(eq(refreshSessions.previousTokenHash, presented), usable));
  if (!reused) return null;
  if (reused.rotatedAt && now.getTime() - reused.rotatedAt.getTime() < ROTATION_GRACE_MS) {
    // Tab kia đã nhận cookie mới, nên chỉ cấp access token.
    return { sessionId: reused.id, userId: reused.userId, refreshToken: null };
  }
  await db.update(refreshSessions).set({ revokedAt: now }).where(eq(refreshSessions.id, reused.id));
  return null;
}

export async function revokeSession(db: Database, refreshToken: string): Promise<void> {
  await db
    .update(refreshSessions)
    .set({ revokedAt: new Date() })
    .where(
      and(
        eq(refreshSessions.tokenHash, hashToken(refreshToken)),
        isNull(refreshSessions.revokedAt),
      ),
    );
}

/** Đọc lại từ database ở mỗi request để khoá tài khoản hay đổi vai trò có hiệu lực ngay. */
export async function loadAuthUser(
  db: Database,
  { userId, sessionId }: { userId: string; sessionId: string },
): Promise<AuthUser | null> {
  const rows = await db
    .select({ role: roles.code, mustChangePassword: users.mustChangePassword })
    .from(refreshSessions)
    .innerJoin(users, eq(users.id, refreshSessions.userId))
    .leftJoin(userRoles, eq(userRoles.userId, users.id))
    .leftJoin(roles, eq(roles.id, userRoles.roleId))
    .where(
      and(
        eq(refreshSessions.id, sessionId),
        eq(users.id, userId),
        eq(users.status, "active"),
        isNull(refreshSessions.revokedAt),
        gt(refreshSessions.expiresAt, new Date()),
      ),
    );
  const [first] = rows;
  if (!first) return null;
  return {
    id: userId,
    roles: rows.flatMap((r) => (r.role ? [r.role as RoleCode] : [])),
    mustChangePassword: first.mustChangePassword,
  };
}
