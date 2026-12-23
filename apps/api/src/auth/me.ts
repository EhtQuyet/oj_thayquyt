import type { Me, RoleCode } from "@thayquyt/contracts";
import { type Database, schema } from "@thayquyt/db";
import { eq } from "drizzle-orm";
import { AppError } from "../errors.ts";

const { educationLevels, roles, studentProfiles, userRoles, users } = schema;

export async function loadMe(db: Database, userId: string): Promise<Me> {
  const [row] = await db
    .select({
      id: users.id,
      email: users.email,
      displayName: users.displayName,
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

  const { profile, level, id, email, displayName } = row;
  return {
    id,
    email,
    displayName,
    roles: owned.map((r) => r.code as RoleCode),
    student:
      profile && level
        ? {
            educationLevel: level,
            grade: profile.grade,
            publicNickname: profile.publicNickname,
            showOnLeaderboard: profile.profileVisibility === "public",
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
