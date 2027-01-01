import {
  type AssignmentAction,
  assignmentListResponseSchema,
  assignmentResponseSchema,
  type Attempt,
  attemptResponseSchema,
  type Answers,
  classReportResponseSchema,
  classroomResponseSchema,
  type CreateAccountsBody,
  type CreateClassroomInput,
  type CreateQuizBody,
  newAccountResponseSchema,
  newAccountsResponseSchema,
  type ExamAction,
  examLobbyResponseSchema,
  type GradeBody,
  joinedResponseSchema,
  journeyReportResponseSchema,
  libraryResponseSchema,
  type LibraryType,
  myClassroomsResponseSchema,
  notificationsResponseSchema,
  type CheckKind,
  checkedQuestionResponseSchema,
  type FixQuestionBody,
  type MarkQuestionBody,
  questionCheckResponseSchema,
  quizListResponseSchema,
  questionReportResponseSchema,
  quizResponseSchema,
  type ReviewQuizBody,
  type RoleCode,
  type SaveAssignmentBody,
  savedResponseSchema,
  similarityResponseSchema,
  type SaveExamBody,
  type SaveQuizBody,
  type ShareAction,
  shareResponseSchema,
  type AddScheduleBody,
  attendanceResponseSchema,
  type CancelScope,
  type SaveAttendanceBody,
  type ScheduleBody,
  type SlipCommentBody,
  slipCommentResponseSchema,
  slipsResponseSchema,
  classMasteryResponseSchema,
  type GradeEssayBody,
  startedResponseSchema,
  studentWorkResponseSchema,
  teacherAssignmentResponseSchema,
  teacherAttemptResponseSchema,
  teacherClassroomResponseSchema,
  teacherClassroomsResponseSchema,
  teacherExamResponseSchema,
  type UpdateClassroomBody,
} from "@thayquyt/contracts";
import type { z } from "zod";
import { type Method, orNull } from "./api.ts";
import { authorized } from "./session.ts";

/** Chỉ để quyết định có hiện đường vào phần lớp học hay không; API tự kiểm tra quyền. */
export const isTeacher = (roles: RoleCode[]) =>
  roles.includes("teacher") || roles.includes("admin");

/** Gọi API rồi lấy phần data. */
export async function call<T>(
  method: Method,
  path: string,
  schema: z.ZodType<{ data: T }>,
  body?: unknown,
): Promise<T> {
  return (await authorized(path, schema, { method, body })).data;
}
/** null khi không có, hoặc người xem không thuộc lớp. */
export const find = <T>(path: string, schema: z.ZodType<{ data: T }>) =>
  orNull(call("GET", path, schema));
const at = encodeURIComponent;

/** Lượt làm bài kèm độ lệch giữa giờ máy chủ và giờ máy này. */
export type LiveAttempt = Attempt & { skew: number };
const live = (attempt: Attempt): LiveAttempt => ({
  ...attempt,
  skew: Date.parse(attempt.serverNow) - Date.now(),
});

export const classes = {
  mine: () => call("GET", "/me/classrooms", myClassroomsResponseSchema),
  get: (id: string) => find(`/classrooms/${at(id)}`, classroomResponseSchema),
  join: (joinCode: string) => call("POST", "/classrooms/join", joinedResponseSchema, { joinCode }),
  assignments: () => call("GET", "/me/assignments", assignmentListResponseSchema),
  assignment: (id: string) => find(`/assignments/${at(id)}`, assignmentResponseSchema),
  answer: (itemId: string, answer: { content: string } | { fileId: string }) =>
    call("POST", `/assignment-items/${itemId}/submissions`, assignmentResponseSchema, answer),
  startQuiz: (itemId: string) =>
    call("POST", `/assignment-items/${itemId}/attempts`, startedResponseSchema),
  lobby: (id: string) => find(`/exams/${at(id)}`, examLobbyResponseSchema),
  startExam: (id: string) => call("POST", `/exams/${id}/attempts`, startedResponseSchema),
  attempt: async (id: string) => {
    const attempt = await find(`/attempts/${at(id)}`, attemptResponseSchema);
    return attempt && live(attempt);
  },
  saveAnswers: (id: string, answers: Answers) =>
    call("PUT", `/attempts/${id}/answers`, savedResponseSchema, { answers }),
  submitAttempt: async (id: string, answers: Answers) =>
    live(await call("POST", `/attempts/${id}/submit`, attemptResponseSchema, { answers })),
};

export const notices = {
  list: () => authorized("/me/notifications", notificationsResponseSchema, { method: "GET" }),
  read: (id?: string) =>
    authorized(`/me/notifications/${id ? `${id}/` : ""}read`, notificationsResponseSchema, {
      method: "POST",
    }),
};

export type QuestionsOf = "assignments" | "exams";
export type SimilarityOf = "assignments" | "exams" | "contests";

const room = (method: Method, path: string, body?: unknown) =>
  call(method, `/teacher${path}`, teacherClassroomResponseSchema, body);
const quiz = (method: Method, path: string, body?: unknown) =>
  call(method, `/teacher/quizzes${path}`, quizResponseSchema, body);
const exam = (method: Method, path: string, body?: unknown) =>
  call(method, `/teacher${path}`, teacherExamResponseSchema, body);
const assignment = (method: Method, path: string, body?: unknown) =>
  call(method, `/teacher${path}`, teacherAssignmentResponseSchema, body);
const workPath = (itemId: string, userId: string, last: string) =>
  `/teacher/assignment-items/${at(itemId)}/${last}/${at(userId)}`;

/** Duyệt nhanh: đọc và cho đạt từng câu của một chặng hoặc một bộ trắc nghiệm. */
export const checkDesk = {
  read: (kind: CheckKind, id: string) =>
    find(`/teacher/checks/${kind}/${at(id)}`, questionCheckResponseSchema),
  mark: (body: MarkQuestionBody) =>
    call("PUT", "/teacher/checks/mark", checkedQuestionResponseSchema, body),
  fix: (body: FixQuestionBody) =>
    call("PUT", "/teacher/checks/question", checkedQuestionResponseSchema, body),
};

export const classDesk = {
  list: () => call("GET", "/teacher/classrooms", teacherClassroomsResponseSchema),
  create: (body: CreateClassroomInput) => room("POST", "/classrooms", body),
  get: (id: string) => find(`/teacher/classrooms/${at(id)}`, teacherClassroomResponseSchema),
  report: (id: string) =>
    call("GET", `/teacher/classrooms/${at(id)}/report`, classReportResponseSchema),
  mastery: (id: string) =>
    call("GET", `/teacher/classrooms/${at(id)}/mastery`, classMasteryResponseSchema),
  gradeEssay: (id: string, body: GradeEssayBody) =>
    call("PUT", `/teacher/attempts/${at(id)}/grades`, teacherAttemptResponseSchema, body),
  slips: (id: string, month: string) =>
    find(`/teacher/classrooms/${at(id)}/slips?month=${at(month)}`, slipsResponseSchema),
  saveSlipComment: (id: string, userId: string, body: SlipCommentBody) =>
    call("PUT", `/teacher/classrooms/${id}/slips/${userId}`, slipCommentResponseSchema, body),
  update: (id: string, body: UpdateClassroomBody) => room("PATCH", `/classrooms/${id}`, body),
  changeCode: (id: string) => room("POST", `/classrooms/${id}/join-code`),
  addMember: (id: string, email: string) => room("POST", `/classrooms/${id}/members`, { email }),
  /** Băm mấy chục mật khẩu mất vài giây, nên chờ lâu hơn bình thường. */
  createAccounts: async (id: string, body: CreateAccountsBody) =>
    (
      await authorized(`/teacher/classrooms/${id}/accounts`, newAccountsResponseSchema, {
        method: "POST",
        body,
        timeoutMs: 60_000,
      })
    ).data,
  resetPassword: (id: string, userId: string) =>
    call("POST", `/teacher/classrooms/${id}/members/${userId}/password`, newAccountResponseSchema),
  removeMember: (id: string, userId: string) =>
    room("DELETE", `/classrooms/${id}/members/${userId}`),
  addSchedule: (id: string, body: AddScheduleBody) =>
    room("POST", `/classrooms/${id}/schedules`, body),
  saveSchedule: (id: string, body: ScheduleBody) => room("PUT", `/schedules/${id}`, body),
  cancelSchedule: (id: string, scope: CancelScope) =>
    room("DELETE", `/schedules/${id}?scope=${scope}`),
  attendance: (id: string) =>
    call("GET", `/teacher/schedules/${at(id)}/attendance`, attendanceResponseSchema),
  saveAttendance: (id: string, body: SaveAttendanceBody) =>
    room("PUT", `/schedules/${id}/attendance`, body),

  library: (type: LibraryType, q: string) =>
    call("GET", `/teacher/library?${new URLSearchParams({ type, q })}`, libraryResponseSchema),
  createAssignment: (classId: string, title: string) =>
    assignment("POST", `/classrooms/${classId}/assignments`, { title }),
  assignment: (id: string) =>
    find(`/teacher/assignments/${at(id)}`, teacherAssignmentResponseSchema),
  saveAssignment: (id: string, body: SaveAssignmentBody) =>
    assignment("PUT", `/assignments/${id}`, body),
  journeyReport: async (itemId: string) =>
    call("GET", `/teacher/assignment-items/${at(itemId)}/journey`, journeyReportResponseSchema),
  moveAssignment: (id: string, action: AssignmentAction) =>
    assignment("POST", `/assignments/${id}/transition`, { action }),
  copyAssignment: (id: string, classroomId: string) =>
    assignment("POST", `/assignments/${id}/copy`, { classroomId }),
  similarity: (of: SimilarityOf, id: string) =>
    call("GET", `/teacher/${of}/${at(id)}/similarity`, similarityResponseSchema),
  questionReport: (of: QuestionsOf, id: string) =>
    call("GET", `/teacher/${of}/${at(id)}/questions`, questionReportResponseSchema),
  reviewQuiz: (of: QuestionsOf, id: string, body: ReviewQuizBody) =>
    call("POST", `/teacher/${of}/${id}/review`, quizResponseSchema, body),
  work: (itemId: string, userId: string) =>
    find(workPath(itemId, userId, "work"), studentWorkResponseSchema),
  grade: (itemId: string, userId: string, body: GradeBody) =>
    call("PUT", workPath(itemId, userId, "grades"), studentWorkResponseSchema, body),

  quizzes: () => call("GET", "/teacher/quizzes", quizListResponseSchema),
  createQuiz: (body: CreateQuizBody) => quiz("POST", "", body),
  quiz: (id: string) => find(`/teacher/quizzes/${at(id)}`, quizResponseSchema),
  saveQuiz: (id: string, body: SaveQuizBody) => quiz("PUT", `/${id}`, body),
  copyQuiz: (id: string) => quiz("POST", `/${id}/copy`),
  shareQuiz: (id: string, action: ShareAction) =>
    call("POST", `/teacher/quizzes/${id}/share`, shareResponseSchema, { action }),
  removeQuiz: (id: string) => call("DELETE", `/teacher/quizzes/${id}`, quizListResponseSchema),

  createExam: (classId: string, title: string) =>
    exam("POST", `/classrooms/${classId}/exams`, { title }),
  exam: (id: string) => find(`/teacher/exams/${at(id)}`, teacherExamResponseSchema),
  saveExam: (id: string, body: SaveExamBody) => exam("PUT", `/exams/${id}`, body),
  moveExam: (id: string, action: ExamAction) => exam("POST", `/exams/${id}/transition`, { action }),
  copyExam: (id: string, classroomId: string) => exam("POST", `/exams/${id}/copy`, { classroomId }),
  attempt: (id: string) => find(`/teacher/attempts/${at(id)}`, teacherAttemptResponseSchema),
};
