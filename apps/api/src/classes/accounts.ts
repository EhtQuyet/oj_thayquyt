import { randomInt } from "node:crypto";
import type { NewAccount } from "@thayquyt/contracts";
import { type Database, schema } from "@thayquyt/db";
import { and, eq, like } from "drizzle-orm";
import { createStudent, revokeAllSessions } from "../auth/accounts.ts";
import { hashPassword } from "../auth/crypto.ts";
import { educationLevelId } from "../auth/me.ts";
import type { AuthUser } from "../auth/sessions.ts";
import { plain } from "../courses/text.ts";
import { addToClass, lockClassroom } from "./classrooms.ts";
import { audit, conflict, notFound } from "./shared.ts";

const { classroomMembers, roles, userRoles, users } = schema;

/** Từ ngắn, không dấu, khó đọc nhầm, để em nhỏ chép từ phiếu giấy vào máy. */
const WORDS =
  "cam meo cho ga vit tho gau voi ho nai sao may nui song bien trang nang gio mua hoa la cay qua tao xoai chuoi dua le mit oi bi ngo khoai banh keo sua tra pho bun com chao xe tau thuyen bay diem but sach vo ban ghe den cua nha vuon ao cau duong tim xanh hong vang nau den lam".split(
    " ",
  );
const word = () => WORDS[randomInt(WORDS.length)] ?? "quyt";
/** Dùng một lần rồi phải đổi, và số lần thử sai bị giới hạn. */
const temporaryPassword = () => `${word()}-${word()}-${randomInt(10_000, 100_000)}`;

/** "Nguyễn Văn An" thành "annv": tên gọi rồi chữ đầu của họ và đệm. */
export function usernameBase(displayName: string): string {
  const words = plain(displayName)
    .replace(/[^a-z0-9\s]/g, "")
    .split(/\s+/)
    .filter(Boolean);
  const given = words.pop() ?? "";
  const base = `${given}${words.map((w) => w[0]).join("")}`.slice(0, 20);
  return /^[a-z][a-z0-9]+$/.test(base) ? base : `hs${base}`;
}

/** Tạo cả loạt hoặc không tạo gì. Mật khẩu tạm chỉ có trong kết quả trả về. */
export async function createAccounts(
  db: Database,
  classroomId: string,
  user: AuthUser,
  {
    names,
    educationLevel,
    grade,
  }: { names: string[]; educationLevel: string; grade: number | null },
): Promise<NewAccount[]> {
  const levelId = await educationLevelId(db, educationLevel);
  // Băm trước khi khoá lớp, vì đây là phần lâu nhất.
  const ready = await Promise.all(
    names.map(async (displayName) => {
      const password = temporaryPassword();
      return { displayName, password, passwordHash: await hashPassword(password) };
    }),
  );
  return db.transaction(async (tx) => {
    const classroom = await lockClassroom(tx, classroomId, user);
    if (classroom.status !== "active") {
      throw conflict("CLASS_ARCHIVED", "Lớp đang cất. Mở lại lớp rồi tạo tài khoản.");
    }
    const made: NewAccount[] = [];
    for (const { displayName, password, passwordHash } of ready) {
      const base = usernameBase(displayName);
      const rows = await tx
        .select({ username: users.username })
        .from(users)
        .where(like(users.username, `${base}%`));
      const taken = new Set(rows.map((r) => r.username));
      let id: string | null = null;
      let username = base;
      // Lượt khác vừa lấy mất tên này thì createStudent trả null và thử số kế tiếp.
      for (let n = 2; id === null; n++) {
        if (!taken.has(username)) {
          id = await createStudent(
            tx,
            {
              username,
              displayName,
              passwordHash,
              mustChangePassword: true,
              homeClassroomId: classroomId,
              lastLoginAt: null,
            },
            levelId,
            grade,
          );
        }
        if (id === null) username = `${base}${n}`;
      }
      await addToClass(tx, classroomId, id);
      made.push({ id, displayName, username, password });
    }
    await audit(tx, user, "classroom.create_accounts", classroomId, {
      after: { userIds: made.map((m) => m.id) },
    });
    return made;
  });
}

/**
 * Cấp mật khẩu tạm mới, chỉ cho tài khoản do chính lớp này tạo và còn trong lớp. Thêm một em có sẵn
 * tài khoản vào lớp thì không vì thế mà chiếm được tài khoản đó.
 */
export async function resetPassword(
  db: Database,
  classroomId: string,
  user: AuthUser,
  userId: string,
): Promise<NewAccount> {
  const password = temporaryPassword();
  const passwordHash = await hashPassword(password);
  return db.transaction(async (tx) => {
    await lockClassroom(tx, classroomId, user);
    const [target] = await tx
      .select({ id: users.id, displayName: users.displayName, username: users.username })
      .from(users)
      .innerJoin(classroomMembers, eq(classroomMembers.userId, users.id))
      .where(
        and(
          eq(users.id, userId),
          eq(users.homeClassroomId, classroomId),
          eq(users.status, "active"),
          eq(classroomMembers.classroomId, classroomId),
          eq(classroomMembers.status, "active"),
        ),
      )
      .for("update", { of: users });
    if (!target?.username) throw notFound();
    const owned = await tx
      .select({ code: roles.code })
      .from(userRoles)
      .innerJoin(roles, eq(roles.id, userRoles.roleId))
      .where(eq(userRoles.userId, userId));
    if (owned.some((r) => r.code !== "student")) {
      throw conflict("HAS_ROLES", "Tài khoản này đã có quyền khác, nhờ quản trị viên giúp.");
    }
    await tx
      .update(users)
      .set({ passwordHash, mustChangePassword: true })
      .where(eq(users.id, userId));
    await revokeAllSessions(tx, userId);
    await audit(tx, user, "user.reset_password", userId, { after: { classroomId } });
    return { ...target, username: target.username, password };
  });
}
