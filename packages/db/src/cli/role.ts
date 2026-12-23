/** Gán hoặc gỡ vai trò khi chưa có trang admin. Dùng: pnpm user:role <email> <+vai-trò | -vai-trò> */
import { and, eq } from "drizzle-orm";
import { connect } from "../client.ts";
import { auditLogs, roles, userRoles, users } from "../schema.ts";
import { databaseUrl } from "./env.ts";

const [email = "", change = ""] = process.argv.slice(2);
const code = change.slice(1);
const { db, close } = connect(databaseUrl());
try {
  if (!/^[+-]\w+$/.test(change))
    throw new Error("Dùng: pnpm user:role <email> <+teacher | -teacher>");
  const [user] = await db.select().from(users).where(eq(users.email, email));
  const [role] = await db.select().from(roles).where(eq(roles.code, code));
  if (!user) throw new Error("Không có tài khoản nào dùng email này");
  if (!role) throw new Error(`Không có vai trò ${code}`);
  await db.transaction(async (tx) => {
    const add = change.startsWith("+");
    if (add) {
      await tx.insert(userRoles).values({ userId: user.id, roleId: role.id }).onConflictDoNothing();
    } else {
      await tx
        .delete(userRoles)
        .where(and(eq(userRoles.userId, user.id), eq(userRoles.roleId, role.id)));
    }
    await tx.insert(auditLogs).values({
      action: add ? "role.granted" : "role.revoked",
      resourceType: "user",
      resourceId: user.id,
      afterJson: { role: code, via: "cli" },
    });
  });
  console.log(`Đã ${change.startsWith("+") ? "thêm" : "gỡ"} vai trò ${code}.`);
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
} finally {
  await close();
}
