import { type BugColor, bugColorSchema, type Me, type RoleCode } from "@thayquyt/contracts";
import { type Database, schema } from "@thayquyt/db";
import type { FileStorage } from "@thayquyt/db/storage";
import { eq } from "drizzle-orm";
import { AppError } from "../errors.ts";
import { imageLink, keyOf } from "../files/store.ts";

const { educationLevels, roles, studentProfiles, userRoles, users } = schema;

/** Em chưa chọn màu thì mỗi tài khoản vẫn có một màu riêng, lần nào mở cũng như nhau. */
export function bugColorOf(userId: string, chosen: string | null): BugColor {
  const colors = bugColorSchema.options;
  const known = colors.find((c) => c === chosen);
  const pick = Number.parseInt(userId.slice(-4), 16) % colors.length;
  return known ?? colors[pick] ?? "do";
}

export async function loadMe(
  db: Database,
  storage: FileStorage | null,
  userId: string,
): Promise<Me> {
  const [row] = await db
    .select({
      id: users.id,
      email: users.email,
      username: users.username,
      mustChangePassword: users.mustChangePassword,
      displayName: users.displayName,
      avatarKey: keyOf(users.avatarId),
      emailVerifiedAt: users.emailVerifiedAt,
      emailNotices: users.emailNotices,
      profile: studentProfiles,
      level: { code: educationLevels.code, name: educationLevels.name },
    })
    .from(users)
    .leftJoin(studentProfiles, eq(studentProfiles.userId, users.id))
    .leftJoin(educationLevels, eq(educationLevels.id, studentProfiles.educationLevelId))
    .where(eq(users.id, userId));
  if (!row) throw new AppError(401, "UNAUTHENTICATED", "Bạn cần đăng nhập");
  const owned = await db
    .select({ code: roles.code })
    .from(userRoles)
    .innerJoin(roles, eq(roles.id, userRoles.roleId))
    .where(eq(userRoles.userId, userId));

  const { username, mustChangePassword } = row;
  const { profile, level, id, email, displayName, emailVerifiedAt, emailNotices } = row;
  return {
    id,
    email,
    username,
    mustChangePassword,
    displayName,
    avatar: await imageLink(storage, row.avatarKey),
    emailVerified: emailVerifiedAt !== null,
    emailNotices,
    roles: owned.map((r) => r.code as RoleCode),
    student:
      profile && level
        ? {
            educationLevel: level,
            grade: profile.grade,
            publicNickname: profile.publicNickname,
            showOnLeaderboard: profile.profileVisibility === "public",
            bugColor: bugColorOf(id, profile.bugColor),
            learningGoal: profile.learningGoal,
          }
        : null,
  };
}

export async function educationLevelId(db: Database, code: string): Promise<string> {
  const [level] = await db
    .select({ id: educationLevels.id })
    .from(educationLevels)
    .where(eq(educationLevels.code, code));
  if (level) return level.id;
  throw new AppError(422, "VALIDATION_ERROR", "Dữ liệu không hợp lệ", [
    { path: "educationLevel", message: "Chọn một cấp học trong danh sách" },
  ]);
}
