import type {
  AccountStatus,
  AdminUserDetail,
  adjustXpInputSchema,
  eraseUserInputSchema,
  RoleCode,
  setRolesInputSchema,
  setStatusInputSchema,
  UserAction,
  userListQuerySchema,
} from "@thayquyt/contracts";
import { loginNameOf } from "@thayquyt/contracts";
import { type Database, schema } from "@thayquyt/db";
import type { FileStorage } from "@thayquyt/db/storage";
import { and, asc, desc, eq, inArray, isNull, or, type SQL, sql } from "drizzle-orm";
import type { z } from "zod";
import { eraseUser } from "../auth/personal-data.ts";
import type { AuthUser } from "../auth/sessions.ts";
import { audit, conflict, invalid, iso, notFound } from "../classes/shared.ts";
import { containing, plainColumn } from "../courses/text.ts";
import { dropAvatars, imageLink, keyOf } from "../files/store.ts";

const {
  educationLevels,
  refreshSessions,
  roles,
  studentProfiles,
  teacherProfiles,
  userRoles,
  users,
  xpTransactions,
} = schema;
export const USERS_PAGE = 20;

/** Bỏ dấu ngay trong database, để gõ "ngoc" vẫn ra "Ngọc". */
const plainName = plainColumn(users.displayName);

const summary = {
  id: users.id,
  email: users.email,
  username: users.username,
  displayName: users.displayName,
  status: users.status,
  createdAt: users.createdAt,
  lastLoginAt: users.lastLoginAt,
};
const withAvatar = { ...summary, avatarKey: keyOf(users.avatarId) };
type Row = Pick<typeof users.$inferSelect, keyof typeof summary> & { avatarKey: string | null };

async function rolesOf(db: Database, userIds: string[]): Promise<Map<string, RoleCode[]>> {
  const found = new Map<string, RoleCode[]>(userIds.map((id) => [id, []]));
  if (userIds.length === 0) return found;
  const rows = await db
    .select({ userId: userRoles.userId, code: roles.code })
    .from(userRoles)
    .innerJoin(roles, eq(roles.id, userRoles.roleId))
    .where(inArray(userRoles.userId, userIds))
    .orderBy(asc(roles.code));
  for (const { userId, code } of rows) found.get(userId)?.push(code as RoleCode);
  return found;
}

const publicRow = async (
  storage: FileStorage | null,
  { avatarKey, ...row }: Row,
  owned: RoleCode[],
) => ({
  ...row,
  avatar: await imageLink(storage, avatarKey),
  status: row.status as AccountStatus,
  roles: owned,
  createdAt: row.createdAt.toISOString(),
  lastLoginAt: iso(row.lastLoginAt),
});

export async function listUsers(
  db: Database,
  storage: FileStorage | null,
  { q, role, status, page }: z.output<typeof userListQuerySchema>,
) {
  const filters: (SQL | undefined)[] = [
    status ? eq(users.status, status) : undefined,
    q
      ? or(
          sql`${plainName} like ${containing(q)}`,
          sql`lower(${users.email}::text) like ${containing(q)}`,
          sql`${users.username}::text like ${containing(q)}`,
        )
      : undefined,
    role
      ? sql`exists (select 1 from ${userRoles} ur join ${roles} r on r.id = ur.role_id where ur.user_id = ${users.id} and r.code = ${role})`
      : undefined,
  ];
  const where = and(...filters);
  const [rows, total] = await Promise.all([
    db
      .select(withAvatar)
      .from(users)
      .where(where)
      .orderBy(desc(users.createdAt), asc(users.id))
      .limit(USERS_PAGE)
      .offset((page - 1) * USERS_PAGE),
    db.$count(users, where),
  ]);
  const owned = await rolesOf(
    db,
    rows.map((r) => r.id),
  );
  return {
    data: await Promise.all(rows.map((r) => publicRow(storage, r, owned.get(r.id) ?? []))),
    meta: { page, pageSize: USERS_PAGE, total },
  };
}

/** Người đang dạy hay quản lý thì phải gỡ vai trò và bàn giao trước, rồi mới xoá được. */
const onlyStudent = (owned: RoleCode[]) => owned.every((r) => r === "student");

/** Không ai tự khoá hay tự đổi quyền của mình, nên hệ thống luôn còn ít nhất một quản trị viên. */
function allowed(
  viewer: AuthUser,
  target: { id: string; email: string | null; status: string; roles: RoleCode[] },
  has: { nickname: boolean; avatar: boolean },
) {
  const actions: UserAction[] = [];
  const isAdmin = viewer.roles.includes("admin");
  if (target.status === "deleted") return actions;
  if (isAdmin && target.id !== viewer.id) {
    actions.push(target.status === "active" ? "suspend" : "restore", "roles");
  }
  if (isAdmin) actions.push("adjust_xp");
  if (target.status === "active" && target.email) actions.push("send_reset");
  if (has.nickname) actions.push("clear_nickname");
  if (has.avatar) actions.push("clear_avatar");
  if (isAdmin && target.id !== viewer.id && onlyStudent(target.roles)) actions.push("erase");
  return actions;
}

export async function loadUser(
  db: Database,
  storage: FileStorage | null,
  viewer: AuthUser,
  id: string,
): Promise<AdminUserDetail> {
  const [row] = await db
    .select({
      user: { ...withAvatar, emailVerifiedAt: users.emailVerifiedAt },
      profile: studentProfiles,
      level: { code: educationLevels.code, name: educationLevels.name },
    })
    .from(users)
    .leftJoin(studentProfiles, eq(studentProfiles.userId, users.id))
    .leftJoin(educationLevels, eq(educationLevels.id, studentProfiles.educationLevelId))
    .where(eq(users.id, id));
  if (!row) throw notFound();
  const [owned, [points]] = await Promise.all([
    rolesOf(db, [id]),
    db
      .select({ xp: sql<number>`coalesce(sum(${xpTransactions.points}), 0)::int` })
      .from(xpTransactions)
      .where(eq(xpTransactions.userId, id)),
  ]);
  const { profile, level } = row;
  const { emailVerifiedAt, ...user } = row.user;
  return {
    ...(await publicRow(storage, user, owned.get(id) ?? [])),
    emailVerified: emailVerifiedAt !== null,
    student:
      profile && level
        ? {
            educationLevel: level,
            grade: profile.grade,
            publicNickname: profile.publicNickname,
            showOnLeaderboard: profile.profileVisibility === "public",
          }
        : null,
    xp: points?.xp ?? 0,
    actions: allowed(
      viewer,
      { ...user, roles: owned.get(id) ?? [] },
      { nickname: Boolean(profile?.publicNickname), avatar: user.avatarKey !== null },
    ),
  };
}

/** Khoá dòng tài khoản và chặn việc không được làm, trước khi đổi bất cứ thứ gì. */
async function lockFor(tx: Database, viewer: AuthUser, id: string, action: UserAction) {
  const [target] = await tx.select().from(users).where(eq(users.id, id)).for("update");
  if (!target) throw notFound();
  if (target.id === viewer.id && ["suspend", "restore", "roles", "erase"].includes(action)) {
    throw conflict("OWN_ACCOUNT", "Không tự khoá, tự xoá hay tự đổi vai trò của mình được");
  }
  if (target.status === "deleted") throw conflict("ACCOUNT_DELETED", "Tài khoản này đã bị xoá");
  return target;
}

export function setStatus(
  db: Database,
  viewer: AuthUser,
  { id, status, reason }: z.output<typeof setStatusInputSchema>,
) {
  return db.transaction(async (tx) => {
    const action = status === "suspended" ? "suspend" : "restore";
    const target = await lockFor(tx, viewer, id, action);
    if (target.status === status) return;
    await tx.update(users).set({ status }).where(eq(users.id, id));
    if (status === "suspended") {
      // Mở khoá sau này thì phải đăng nhập lại, phiên cũ không sống dậy.
      await tx
        .update(refreshSessions)
        .set({ revokedAt: new Date() })
        .where(and(eq(refreshSessions.userId, id), isNull(refreshSessions.revokedAt)));
    }
    await audit(tx, viewer, `user.${action}`, id, {
      before: { status: target.status },
      after: { status, reason },
    });
  });
}

export function setRoles(
  db: Database,
  viewer: AuthUser,
  input: z.output<typeof setRolesInputSchema>,
) {
  const { id } = input;
  const next = [...new Set(input.roles)].sort();
  return db.transaction(async (tx) => {
    await lockFor(tx, viewer, id, "roles");
    const before = (await rolesOf(tx, [id])).get(id) ?? [];
    if (before.join() === next.join()) return;
    const known = await tx.select().from(roles).where(inArray(roles.code, next));
    await tx.delete(userRoles).where(eq(userRoles.userId, id));
    await tx.insert(userRoles).values(known.map((r) => ({ userId: id, roleId: r.id })));
    if (next.includes("teacher")) {
      await tx
        .insert(teacherProfiles)
        .values({ userId: id, approvalStatus: "approved" })
        .onConflictDoUpdate({
          target: teacherProfiles.userId,
          set: { approvalStatus: "approved" },
        });
    }
    await audit(tx, viewer, "user.roles", id, {
      before: { roles: before },
      after: { roles: next },
    });
  });
}

/** Biệt danh không phù hợp: gỡ đi và ẩn khỏi bảng xếp hạng. Em đặt lại cái khác được. */
export function clearNickname(db: Database, viewer: AuthUser, id: string) {
  return db.transaction(async (tx) => {
    await lockFor(tx, viewer, id, "clear_nickname");
    const [profile] = await tx.select().from(studentProfiles).where(eq(studentProfiles.userId, id));
    if (!profile?.publicNickname) return;
    await tx
      .update(studentProfiles)
      .set({ publicNickname: null, profileVisibility: "private" })
      .where(eq(studentProfiles.userId, id));
    await audit(tx, viewer, "user.clear_nickname", id, {
      before: { publicNickname: profile.publicNickname },
    });
  });
}

/** Ảnh không phù hợp: gỡ khỏi mọi nơi. Nhật ký chỉ ghi việc đã gỡ, không giữ ảnh. */
export function clearAvatar(db: Database, viewer: AuthUser, id: string) {
  return db.transaction(async (tx) => {
    const target = await lockFor(tx, viewer, id, "clear_avatar");
    if (!target.avatarId) return;
    await tx.update(users).set({ avatarId: null }).where(eq(users.id, id));
    await dropAvatars(tx, id, null);
    await audit(tx, viewer, "user.clear_avatar", id);
  });
}

export function adjustXp(
  db: Database,
  viewer: AuthUser,
  { id, points, reason, clientRequestId }: z.output<typeof adjustXpInputSchema>,
) {
  return db.transaction(async (tx) => {
    await lockFor(tx, viewer, id, "adjust_xp");
    const added = await tx
      .insert(xpTransactions)
      .values({
        userId: id,
        sourceType: "adjustment",
        points,
        reason,
        idempotencyKey: `adjustment:${id}:${clientRequestId}`,
      })
      .onConflictDoNothing({ target: xpTransactions.idempotencyKey })
      .returning({ id: xpTransactions.id });
    if (added.length > 0)
      await audit(tx, viewer, "user.adjust_xp", id, { after: { points, reason } });
  });
}

/** Xoá hẳn dữ liệu của một người. Phải gõ đúng email hoặc tên tài khoản, và người đó không còn vai trò nào ngoài học sinh. */
export function eraseAccount(
  db: Database,
  viewer: AuthUser,
  { id, email, reason }: z.output<typeof eraseUserInputSchema>,
) {
  return db.transaction(async (tx) => {
    const target = await lockFor(tx, viewer, id, "erase");
    const owned = (await rolesOf(tx, [id])).get(id) ?? [];
    if (!onlyStudent(owned)) {
      throw conflict("HAS_ROLES", "Gỡ các vai trò khác của người này trước khi xoá");
    }
    if (loginNameOf(target).toLowerCase() !== email.toLowerCase()) {
      throw invalid("email", "Không khớp với tài khoản này");
    }
    await eraseUser(tx, id);
    await audit(tx, viewer, "user.erase", id, { after: { reason } });
  });
}
