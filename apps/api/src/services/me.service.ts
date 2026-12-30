import {
  cppPlacementInputSchema,
  EXPORTS_PER_HOUR,
  updateMeInputSchema,
} from "@thayquyt/contracts";
import { type Database, schema } from "@thayquyt/db";
import { eq } from "drizzle-orm";
import type { ServiceSchema } from "moleculer";
import { actionFactory } from "../action.ts";
import type { Dependencies } from "../app.ts";
import { enqueueMail } from "../auth/account-mail.ts";
import { educationLevelId, loadMe } from "../auth/me.ts";
import { personalData } from "../auth/personal-data.ts";
import { plain } from "../courses/text.ts";
import { dropAvatars, ownFile } from "../files/store.ts";
import { AppError } from "../errors.ts";
import { readCppPath, saveCppPlacement } from "../progress/cpp-path.ts";
import { enforceLimit } from "../rate-limit.ts";

const { studentProfiles, users } = schema;

/**
 * Biệt danh trùng tên hiển thị thì coi như chưa đặt. Danh sách bài nộp và bảng contest cho các bạn thấy
 * biệt danh, nên để vậy là lộ tên thật ở đó.
 */
async function dropSameNickname(tx: Database, userId: string) {
  const [now] = await tx
    .select({ name: users.displayName, nickname: studentProfiles.publicNickname })
    .from(studentProfiles)
    .innerJoin(users, eq(users.id, studentProfiles.userId))
    .where(eq(studentProfiles.userId, userId));
  const same = (text: string) => plain(text).replace(/\s+/g, " ");
  if (!now?.nickname || same(now.nickname) !== same(now.name)) return;
  await tx
    .update(studentProfiles)
    .set({ publicNickname: null })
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
        allowTemporary: true,
        handler: async ({ user }) => ({ data: await loadMe(db, storage, user.id) }),
      }),

      cppPath: defineAction({
        access: ["student"],
        handler: async ({ user }) => ({ data: await readCppPath(db, user.id) }),
      }),

      saveCppPlacement: defineAction({
        access: ["student"],
        input: cppPlacementInputSchema,
        handler: async ({ user, input }) => ({
          data: await saveCppPlacement(db, user.id, input.answers),
        }),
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
          if (!me.email) {
            throw new AppError(409, "NO_EMAIL", "Tài khoản này không có email");
          }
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
            profileVisibility:
              showOnLeaderboard === undefined
                ? undefined
                : showOnLeaderboard
                  ? "public"
                  : "private",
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
            await dropSameNickname(tx, user.id);
          });
          return { data: await loadMe(db, storage, user.id) };
        },
      }),
    },
  };
}
