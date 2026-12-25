import { type Database, schema } from "@thayquyt/db";
import { and, eq, isNull } from "drizzle-orm";
import { AppError } from "../errors.ts";
import { educationLevelId } from "./me.ts";
import type { GoogleIdentity } from "./google.ts";

const { notifications, refreshSessions, roles, studentProfiles, userRoles, users } = schema;

/** Google không cho biết cấp học, nên đặt tạm rồi mời em xem lại ở hồ sơ. */
const DEFAULT_LEVEL = "thcs";

/** Trả null khi email hoặc tên tài khoản đã có người dùng: ràng buộc unique quyết định, nên hai lượt cùng lúc chỉ một lượt được. */
export async function createStudent(
  tx: Database,
  values: typeof users.$inferInsert,
  levelId: string,
  grade: number | null = null,
): Promise<string | null> {
  const [created] = await tx
    .insert(users)
    .values({ lastLoginAt: new Date(), ...values })
    .onConflictDoNothing()
    .returning({ id: users.id });
  if (!created) return null;
  await tx.insert(studentProfiles).values({ userId: created.id, educationLevelId: levelId, grade });
  const [role] = await tx.select().from(roles).where(eq(roles.code, "student"));
  if (!role) throw new Error("Chưa seed vai trò student");
  await tx.insert(userRoles).values({ userId: created.id, roleId: role.id });
  return created.id;
}

export const revokeAllSessions = (tx: Database, userId: string) =>
  tx
    .update(refreshSessions)
    .set({ revokedAt: new Date() })
    .where(and(eq(refreshSessions.userId, userId), isNull(refreshSessions.revokedAt)));

function nameOf({ name, email }: GoogleIdentity): string {
  const given = name.replace(/\s+/g, " ").trim().slice(0, 50).trim();
  if (given.length >= 2) return given;
  const local = (email.split("@")[0] ?? "").slice(0, 50);
  return local.length >= 2 ? local : "Bạn mới";
}

/** Tìm tài khoản theo mã Google rồi tới email; chưa có thì tạo. */
export async function enterWithGoogle(
  tx: Database,
  identity: GoogleIdentity,
  canRegister: boolean,
): Promise<{ userId: string; created: boolean }> {
  const { subject, email } = identity;
  const known = await findKnown(tx, identity);
  if (known) return { userId: known, created: false };
  if (!canRegister) throw new AppError(403, "REGISTRATION_CLOSED", "ThayQuyt chưa mở đăng ký");
  const userId = await createStudent(
    tx,
    {
      email,
      displayName: nameOf(identity),
      googleSubject: subject,
      emailVerifiedAt: new Date(),
    },
    await educationLevelId(tx, DEFAULT_LEVEL),
  );
  if (userId) return { userId, created: true };
  // Lượt khác vừa tạo xong tài khoản này.
  const other = await findKnown(tx, identity);
  if (!other) throw new Error("Không tạo và cũng không tìm thấy tài khoản Google");
  return { userId: other, created: false };
}

async function findKnown(tx: Database, { subject, email }: GoogleIdentity) {
  const pick = {
    id: users.id,
    status: users.status,
    passwordHash: users.passwordHash,
    googleSubject: users.googleSubject,
    emailVerifiedAt: users.emailVerifiedAt,
  };
  const [linked] = await tx.select(pick).from(users).where(eq(users.googleSubject, subject));
  const [user] = linked
    ? [linked]
    : await tx.select(pick).from(users).where(eq(users.email, email)).for("update");
  if (!user) return null;
  if (user.status !== "active") {
    throw new AppError(403, "ACCOUNT_SUSPENDED", "Tài khoản đang bị khoá");
  }
  if (linked) return user.id;
  if (user.googleSubject !== null) {
    throw new AppError(
      409,
      "GOOGLE_MISMATCH",
      "Email này đang gắn với một tài khoản Google khác. Nhờ người quản trị kiểm tra giúp.",
    );
  }
  await tx
    .update(users)
    .set({ googleSubject: subject, emailVerifiedAt: user.emailVerifiedAt ?? new Date() })
    .where(eq(users.id, user.id));
  /*
   * Email chưa từng xác nhận thì mật khẩu có thể do người khác đặt khi đăng ký hộ bằng email này.
   * Chủ email đã tới, nên mật khẩu và các phiên cũ hết hiệu lực.
   */
  if (user.emailVerifiedAt === null && user.passwordHash !== null) {
    await tx.update(users).set({ passwordHash: null }).where(eq(users.id, user.id));
    await revokeAllSessions(tx, user.id);
    await tx.insert(notifications).values({
      userId: user.id,
      type: "account",
      title: "Từ giờ bạn vào bằng Google",
      body: "Mật khẩu cũ đã tắt vì email này trước đó chưa được xác nhận. Muốn dùng lại mật khẩu thì bấm Quên mật khẩu ở trang đăng nhập.",
      link: "/ho-so",
    });
  }
  return user.id;
}
