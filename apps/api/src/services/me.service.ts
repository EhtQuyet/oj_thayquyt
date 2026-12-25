import { EXPORTS_PER_HOUR, updateMeInputSchema } from "@thayquyt/contracts";
import { type Database, schema } from "@thayquyt/db";
import { eq } from "drizzle-orm";
import type { ServiceSchema } from "moleculer";
import { actionFactory } from "../action.ts";
import type { Dependencies } from "../app.ts";
import { enqueueMail } from "../auth/account-mail.ts";
import { educationLevelId, loadMe } from "../auth/me.ts";
import { personalData } from "../auth/personal-data.ts";
import { invalid } from "../classes/shared.ts";
import { plain } from "../courses/text.ts";
import { dropAvatars, ownFile } from "../files/store.ts";
import { enforceLimit } from "../rate-limit.ts";

const { studentProfiles, users } = schema;

/**
 * Lên bảng xếp hạng phải có biệt danh khác tên thật. Xoá hoặc đổi biệt danh thành tên thật thì tự ẩn,
 * còn đang xin bật thì báo lỗi ngay tại ô biệt danh.
 */
async function settleVisibility(tx: Database, userId: string, wanted: boolean | undefined) {
  const [now] = await tx
    .select({
      name: users.displayName,
      nickname: studentProfiles.publicNickname,
      visibility: studentProfiles.profileVisibility,
    })
    .from(studentProfiles)
    .innerJoin(users, eq(users.id, studentProfiles.userId))
    .where(eq(studentProfiles.userId, userId));
  if (!now) return;
  const same = (text: string) => plain(text).replace(/\s+/g, " ");
  const problem = !now.nickname
    ? "Đặt biệt danh trước khi lên bảng xếp hạng"
    : same(now.nickname) === same(now.name)
      ? "Biệt danh đang trùng tên hiển thị. Chọn một biệt danh khác."
      : null;
  if (wanted && problem) throw invalid("publicNickname", problem);
  const show = (wanted ?? now.visibility === "public") && !problem;
  await tx
    .update(studentProfiles)
    .set({ profileVisibility: show ? "public" : "private" })
    .where(eq(studentProfiles.userId, userId));
}

/** Ảnh cũ bị bỏ ngay, để ảnh đã gỡ không còn nằm trong kho. */
async function setAvatar(tx: Database, userId: string, avatarId: string | null) {
  if (avatarId) await ownFile(tx, avatarId, userId, "avatar");
  await tx.update(users).set({ avatarId }).where(eq(users.id, userId));
  await dropAvatars(tx, userId, avatarId);
}

export function meService(deps: Dependencies): ServiceSchema {
  const { db, limiter, storage } = deps;
  const defineAction = actionFactory(deps);
  return {
    name: "me",
    actions: {
      get: defineAction({
        access: "user",
        handler: async ({ user }) => ({ data: await loadMe(db, storage, user.id) }),
      }),

      data: defineAction({
        access: "user",
        async handler({ user }) {
          await enforceLimit(limiter, `export:${user.id}`, EXPORTS_PER_HOUR, 3600);
          return { data: await personalData(db, user.id) };
        },
      }),

      /** Gửi thư có liên kết xác nhận email. Đã xác nhận rồi thì không gửi nữa. */
      sendVerification: defineAction({
        access: "user",
        async handler({ user, meta }) {
          const me = await loadMe(db, storage, user.id);
          if (!me.emailVerified) {
            await enforceLimit(limiter, `mail:${me.email.toLowerCase()}`, 5, 3600);
            await enqueueMail(db, user.id, "user.verify_email");
          }
          meta.$statusCode = 202;
          return { data: { status: me.emailVerified ? "ALREADY_VERIFIED" : "VERIFY_SENT" } };
        },
      }),

      update: defineAction({
        access: "user",
        input: updateMeInputSchema,
        async handler({ input, user }) {
          const { displayName, educationLevel, publicNickname, learningGoal, grade } = input;
          const { showOnLeaderboard, emailNotices, avatarId } = input;
          const profile = {
            publicNickname,
            learningGoal,
            grade,
            bugColor: input.bugColor,
            educationLevelId: educationLevel && (await educationLevelId(db, educationLevel)),
          };
          await db.transaction(async (tx) => {
            if (displayName !== undefined || emailNotices !== undefined) {
              await tx
                .update(users)
                .set({ displayName, emailNotices })
                .where(eq(users.id, user.id));
            }
            if (avatarId !== undefined) await setAvatar(tx, user.id, avatarId);
            if (Object.values(profile).some((v) => v !== undefined)) {
              await tx
                .update(studentProfiles)
                .set(profile)
                .where(eq(studentProfiles.userId, user.id));
            }
            await settleVisibility(tx, user.id, showOnLeaderboard);
          });
          return { data: await loadMe(db, storage, user.id) };
        },
      }),
    },
  };
}
