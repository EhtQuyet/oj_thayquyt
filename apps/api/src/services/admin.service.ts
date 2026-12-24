import {
  adjustXpInputSchema,
  auditListQuerySchema,
  eraseUserInputSchema,
  idInputSchema,
  platformReportQuerySchema,
  type RoleCode,
  setRolesInputSchema,
  setStatusInputSchema,
  userListQuerySchema,
} from "@thayquyt/contracts";
import { purgeFiles } from "@thayquyt/db";
import type { ServiceSchema } from "moleculer";
import { actionFactory } from "../action.ts";
import { listAudit } from "../admin/audit-list.ts";
import { platformReport } from "../admin/report.ts";
import {
  adjustXp,
  clearNickname,
  eraseAccount,
  listUsers,
  loadUser,
  setRoles,
  setStatus,
} from "../admin/users.ts";
import type { Dependencies } from "../app.ts";
import { enqueueMail } from "../auth/account-mail.ts";
import { audit, conflict } from "../classes/shared.ts";
import { enforceLimit } from "../rate-limit.ts";

/** Hỗ trợ tra cứu, gửi thư đặt lại mật khẩu và gỡ biệt danh. Khoá, đổi quyền, sửa điểm là của admin. */
const SUPPORT = ["support"] satisfies RoleCode[];

export function adminService(deps: Dependencies): ServiceSchema {
  const { db, limiter, storage, onError } = deps;
  const defineAction = actionFactory(deps);
  return {
    name: "admin",
    actions: {
      users: defineAction({
        access: SUPPORT,
        input: userListQuerySchema,
        handler: ({ input }) => listUsers(db, input),
      }),

      user: defineAction({
        access: SUPPORT,
        input: idInputSchema,
        handler: async ({ input, user }) => ({ data: await loadUser(db, user, input.id) }),
      }),

      setStatus: defineAction({
        access: ["admin"],
        input: setStatusInputSchema,
        async handler({ input, user }) {
          await setStatus(db, user, input);
          return { data: await loadUser(db, user, input.id) };
        },
      }),

      setRoles: defineAction({
        access: ["admin"],
        input: setRolesInputSchema,
        async handler({ input, user }) {
          await setRoles(db, user, input);
          return { data: await loadUser(db, user, input.id) };
        },
      }),

      adjustXp: defineAction({
        access: ["admin"],
        input: adjustXpInputSchema,
        async handler({ input, user }) {
          await adjustXp(db, user, input);
          return { data: await loadUser(db, user, input.id) };
        },
      }),

      /** Người hỗ trợ không thấy liên kết: thư chỉ tới hộp thư của chủ tài khoản. */
      sendReset: defineAction({
        access: SUPPORT,
        input: idInputSchema,
        async handler({ input: { id }, user, meta }) {
          const target = await loadUser(db, user, id);
          if (target.status !== "active") {
            throw conflict("ACCOUNT_SUSPENDED", "Tài khoản đang bị khoá nên chưa gửi thư được");
          }
          await enforceLimit(limiter, `mail:${target.email.toLowerCase()}`, 5, 3600);
          await db.transaction(async (tx) => {
            await enqueueMail(tx, id, "user.reset_password");
            await audit(tx, user, "user.send_reset", id);
          });
          meta.$statusCode = 202;
          return { data: target };
        },
      }),

      clearNickname: defineAction({
        access: SUPPORT,
        input: idInputSchema,
        async handler({ input: { id }, user }) {
          await clearNickname(db, user, id);
          return { data: await loadUser(db, user, id) };
        },
      }),

      /** Không quay lại được. Chỉ dùng khi chủ tài khoản hoặc người giám hộ yêu cầu xoá. */
      erase: defineAction({
        access: ["admin"],
        input: eraseUserInputSchema,
        async handler({ input, user }) {
          await eraseAccount(db, user, input);
          if (storage) {
            // Tài khoản đã xoá xong. Kho tệp lỗi thì db:clean xoá nốt các tệp.
            await purgeFiles(db, storage).catch((e: unknown) => onError("Chưa xoá được tệp", e));
          }
          return { data: await loadUser(db, user, input.id) };
        },
      }),

      report: defineAction({
        access: ["admin"],
        input: platformReportQuerySchema,
        handler: async ({ input }) => ({ data: await platformReport(db, input.days) }),
      }),

      auditLogs: defineAction({
        access: ["admin"],
        input: auditListQuerySchema,
        handler: ({ input }) => listAudit(db, input),
      }),
    },
  };
}
