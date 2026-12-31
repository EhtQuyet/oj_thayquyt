import {
  addMemberInputSchema,
  createAccountsInputSchema,
  createClassroomInputSchema,
  idInputSchema,
  joinClassroomInputSchema,
  JOINS_PER_10_MINUTES,
  removeMemberInputSchema,
  saveAttendanceInputSchema,
  scheduleInputSchema,
  slipCommentInputSchema,
  slipsInputSchema,
  addScheduleInputSchema,
  cancelScheduleInputSchema,
  updateClassroomInputSchema,
} from "@thayquyt/contracts";
import type { ServiceSchema } from "moleculer";
import { actionFactory } from "../action.ts";
import type { Dependencies } from "../app.ts";
import type { AuthUser } from "../auth/sessions.ts";
import {
  addMember,
  addSchedule,
  cancelSchedule,
  changeJoinCode,
  createClassroom,
  joinClassroom,
  listClassrooms,
  listMyClassrooms,
  loadClassroom,
  loadTeacherClassroom,
  removeMember,
  saveSchedule,
  loadAttendance,
  saveAttendance,
  updateClassroom,
} from "../classes/classrooms.ts";
import { createAccounts, resetPassword } from "../classes/accounts.ts";
import { classReport } from "../classes/report.ts";
import { classSlips, saveSlipComment } from "../classes/slips.ts";
import { CLASS_ROLES } from "../classes/shared.ts";
import { enforceLimit } from "../rate-limit.ts";

const ADDS_PER_MINUTE = 30;
const BATCHES_PER_HOUR = 20;
const RESETS_PER_HOUR = 120;

/** Lớp học, thành viên và lịch. Link học chỉ nằm trong phản hồi cho người của lớp. */
export function classroomService(deps: Dependencies): ServiceSchema {
  const { db, limiter } = deps;
  const defineAction = actionFactory(deps);
  const show = async (id: string, user: AuthUser) => ({
    data: await loadTeacherClassroom(db, id, user),
  });
  return {
    name: "classroom",
    actions: {
      listJoined: defineAction({
        access: "user",
        handler: async ({ user }) => ({ data: await listMyClassrooms(db, user.id) }),
      }),

      join: defineAction({
        access: "user",
        input: joinClassroomInputSchema,
        async handler({ input: { joinCode }, user }) {
          await enforceLimit(limiter, `join:${user.id}`, JOINS_PER_10_MINUTES, 600);
          return { data: { id: await joinClassroom(db, joinCode, user.id) } };
        },
      }),

      get: defineAction({
        access: "user",
        input: idInputSchema,
        handler: async ({ input, user }) => ({ data: await loadClassroom(db, input.id, user.id) }),
      }),

      listMine: defineAction({
        access: CLASS_ROLES,
        handler: async ({ user }) => ({ data: await listClassrooms(db, user) }),
      }),

      create: defineAction({
        access: CLASS_ROLES,
        input: createClassroomInputSchema,
        async handler({ input, user, meta }) {
          const id = await createClassroom(db, user, input);
          meta.$statusCode = 201;
          return show(id, user);
        },
      }),

      getMine: defineAction({
        access: CLASS_ROLES,
        input: idInputSchema,
        handler: ({ input, user }) => show(input.id, user),
      }),

      report: defineAction({
        access: CLASS_ROLES,
        input: idInputSchema,
        handler: async ({ input, user }) => ({ data: await classReport(db, input.id, user) }),
      }),

      /** Phiếu kết quả từng tháng để giáo viên in cho gia đình. Không tự gửi đi đâu. */
      slips: defineAction({
        access: CLASS_ROLES,
        input: slipsInputSchema,
        handler: async ({ input: { id, month }, user }) => ({
          data: await classSlips(db, id, month, user),
        }),
      }),

      saveSlipComment: defineAction({
        access: CLASS_ROLES,
        input: slipCommentInputSchema,
        handler: async ({ input, user }) => ({ data: await saveSlipComment(db, input, user) }),
      }),

      update: defineAction({
        access: CLASS_ROLES,
        input: updateClassroomInputSchema,
        async handler({ input: { id, ...change }, user }) {
          await updateClassroom(db, id, user, change);
          return show(id, user);
        },
      }),

      changeCode: defineAction({
        access: CLASS_ROLES,
        input: idInputSchema,
        async handler({ input: { id }, user }) {
          await changeJoinCode(db, id, user);
          return show(id, user);
        },
      }),

      addMember: defineAction({
        access: CLASS_ROLES,
        input: addMemberInputSchema,
        async handler({ input: { id, email }, user }) {
          // Câu trả lời cho biết email có tài khoản hay không, nên phải chặn dò hàng loạt.
          await enforceLimit(limiter, `add-member:${user.id}`, ADDS_PER_MINUTE, 60);
          await addMember(db, id, user, email);
          return show(id, user);
        },
      }),

      createAccounts: defineAction({
        access: CLASS_ROLES,
        input: createAccountsInputSchema,
        // Băm mấy chục mật khẩu mất vài giây.
        timeout: 60_000,
        async handler({ input: { id, ...body }, user, meta }) {
          await enforceLimit(limiter, `accounts:${user.id}`, BATCHES_PER_HOUR, 3600);
          const data = await createAccounts(db, id, user, body);
          meta.$statusCode = 201;
          return { data };
        },
      }),

      resetPassword: defineAction({
        access: CLASS_ROLES,
        input: removeMemberInputSchema,
        async handler({ input: { id, userId }, user }) {
          await enforceLimit(limiter, `reset:${user.id}`, RESETS_PER_HOUR, 3600);
          return { data: await resetPassword(db, id, user, userId) };
        },
      }),

      removeMember: defineAction({
        access: CLASS_ROLES,
        input: removeMemberInputSchema,
        async handler({ input: { id, userId }, user }) {
          await removeMember(db, id, user, userId);
          return show(id, user);
        },
      }),

      addSchedule: defineAction({
        access: CLASS_ROLES,
        input: addScheduleInputSchema,
        async handler({ input: { id, ...content }, user, meta }) {
          await addSchedule(db, id, user, content);
          meta.$statusCode = 201;
          return show(id, user);
        },
      }),

      saveSchedule: defineAction({
        access: CLASS_ROLES,
        input: scheduleInputSchema,
        handler: async ({ input: { id, ...content }, user }) =>
          show(await saveSchedule(db, id, user, content), user),
      }),

      cancelSchedule: defineAction({
        access: CLASS_ROLES,
        input: cancelScheduleInputSchema,
        handler: async ({ input: { id, scope }, user }) =>
          show(await cancelSchedule(db, id, user, scope), user),
      }),

      attendance: defineAction({
        access: CLASS_ROLES,
        input: idInputSchema,
        handler: async ({ input, user }) => ({ data: await loadAttendance(db, input.id, user) }),
      }),

      saveAttendance: defineAction({
        access: CLASS_ROLES,
        input: saveAttendanceInputSchema,
        handler: async ({ input: { id, marks }, user }) =>
          show(await saveAttendance(db, id, user, marks), user),
      }),
    },
  };
}
