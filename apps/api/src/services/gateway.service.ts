import type { IncomingMessage, ServerResponse } from "node:http";
import { randomUUID } from "node:crypto";
import type { Context, Service, ServiceSchema, ServiceSettingSchema } from "moleculer";
import ApiGateway from "moleculer-web";
import type { ClientInfo, Meta } from "../action.ts";
import type { Dependencies } from "../app.ts";
import type { Traffic } from "../monitoring/traffic.ts";
import { REFRESH_COOKIE } from "./auth.service.ts";
import { toApiError, toLogError } from "../errors.ts";

/** Mỗi proxy tin cậy nối thêm một địa chỉ vào cuối, nên đếm từ phải sang; phần bên trái client tự đặt được. */
export function clientIp(req: IncomingMessage, trustedHops: number): string {
  const socket = req.socket.remoteAddress ?? "khong-ro";
  if (trustedHops === 0) return socket;
  const forwarded = String(req.headers["x-forwarded-for"] ?? "").split(",");
  return forwarded.at(-trustedHops)?.trim() || socket;
}

function readClient(req: IncomingMessage, trustedHops: number): ClientInfo {
  const cookie = (req.headers.cookie ?? "")
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${REFRESH_COOKIE}=`));
  return {
    ip: clientIp(req, trustedHops),
    origin: req.headers.origin ?? null,
    accessToken: /^Bearer (\S+)$/.exec(req.headers.authorization ?? "")?.[1] ?? null,
    refreshToken: cookie?.slice(REFRESH_COOKIE.length + 1) || null,
  };
}

type GatewayRequest = IncomingMessage & { $ctx?: { requestID?: string | null } };

export const ALIASES = {
  "GET health/live": "health.live",
  "GET health/ready": "health.ready",
  "GET metrics": "monitoring.metrics",
  "POST client-errors": "monitoring.clientError",
  "GET catalog/education-levels": "catalog.educationLevels",
  "GET catalog/subjects": "library.subjects",
  "GET catalog/practice": "library.practice",
  "GET catalog/documents": "library.documents",
  "POST practice/:id/attempts": "library.startPractice",
  "GET me/reviews": "library.reviews",
  "POST me/reviews/:id": "library.answerReview",
  "GET teacher/documents": "library.teacherDocuments",
  "POST teacher/documents": "library.createDocument",
  "PUT teacher/documents/:id": "library.saveDocument",
  "POST teacher/documents/:id/share": "library.shareDocument",
  "DELETE teacher/documents/:id": "library.removeDocument",
  "GET catalog/courses": "catalog.courses",
  "GET catalog/courses/:slug": "catalog.course",
  "POST auth/register": "auth.register",
  "POST auth/login": "auth.login",
  "GET auth/options": "auth.options",
  "POST auth/google": "auth.google",
  "POST auth/verify-email": "auth.verifyEmail",
  "POST auth/refresh": "auth.refresh",
  "POST auth/logout": "auth.logout",
  "POST auth/forgot-password": "auth.forgotPassword",
  "POST auth/reset-password": "auth.resetPassword",
  "GET me": "me.get",
  "PATCH me": "me.update",
  "POST me/verify-email": "me.sendVerification",
  "POST me/password": "auth.changePassword",
  "GET me/data": "me.data",
  "GET me/cpp-path": "me.cppPath",
  "PUT me/cpp-path/placement": "me.saveCppPlacement",
  "GET me/enrollments": "learning.enrollments",
  "POST courses/:courseId/enroll": "learning.enroll",
  "GET courses/:courseId/content": "learning.content",
  "GET lessons/:lessonId": "learning.lesson",
  "PUT lessons/:lessonId/progress": "learning.saveProgress",
  "GET problems": "problems.list",
  "GET catalog/problem-topics": "problems.topics",
  "GET problems/:slug": "problems.get",
  "GET problems/:slug/solution": "problems.solution",
  "POST problems/:problemId/submissions": "judge.submit",
  "POST problems/:problemId/runs": "judge.run",
  "GET submissions/:id": "judge.submission",
  "GET runs/:id": "judge.getRun",
  "GET submissions": "judge.list",
  "GET me/problems": "judge.tried",
  "GET me/error-notebook": "judge.notebook",
  "GET me/problems/next": "problems.next",
  "GET judge/status": "judge.status",
  "GET teacher/problems": "problems.listMine",
  "POST teacher/problems": "problems.create",
  "GET teacher/problems/:id": "problems.getMine",
  "PUT teacher/problems/:id": "problems.save",
  "POST teacher/problems/:id/transition": "problems.transition",
  "GET scratch/activities": "scratch.list",
  "GET scratch/activities/:slug": "scratch.get",
  "POST scratch/activities/:activityId/submissions": "scratch.submit",
  "GET me/scratch-submissions": "scratch.history",
  "GET teacher/scratch/activities": "scratch.listMine",
  "POST teacher/scratch/activities": "scratch.create",
  "GET teacher/scratch/activities/:id": "scratch.getMine",
  "PUT teacher/scratch/activities/:id": "scratch.save",
  "POST teacher/scratch/activities/:id/transition": "scratch.transition",
  "GET teacher/submissions/:id": "judge.reviewDetail",
  "GET teacher/scratch/submissions": "scratch.grading",
  "GET teacher/scratch/submissions/:id": "scratch.gradingDetail",
  "POST teacher/scratch/submissions/:id/review": "scratch.review",
  "GET me/classrooms": "classroom.listJoined",
  "POST classrooms/join": "classroom.join",
  "GET classrooms/:id": "classroom.get",
  "GET teacher/classrooms": "classroom.listMine",
  "POST teacher/classrooms": "classroom.create",
  "GET teacher/classrooms/:id": "classroom.getMine",
  "PATCH teacher/classrooms/:id": "classroom.update",
  "GET teacher/classrooms/:id/report": "classroom.report",
  "POST teacher/classrooms/:id/join-code": "classroom.changeCode",
  "POST teacher/classrooms/:id/members": "classroom.addMember",
  "POST teacher/classrooms/:id/accounts": "classroom.createAccounts",
  "POST teacher/classrooms/:id/members/:userId/password": "classroom.resetPassword",
  "DELETE teacher/classrooms/:id/members/:userId": "classroom.removeMember",
  "POST teacher/classrooms/:id/schedules": "classroom.addSchedule",
  "PUT teacher/schedules/:id": "classroom.saveSchedule",
  "DELETE teacher/schedules/:id": "classroom.cancelSchedule",
  "GET teacher/schedules/:id/attendance": "classroom.attendance",
  "PUT teacher/schedules/:id/attendance": "classroom.saveAttendance",
  "GET me/assignments": "assignment.list",
  "GET assignments/:id": "assignment.get",
  "POST assignment-items/:id/submissions": "assignment.submit",
  "POST assignment-items/:id/attempts": "assignment.startQuiz",
  "GET teacher/library": "assignment.library",
  "POST teacher/classrooms/:id/assignments": "assignment.create",
  "GET teacher/assignments/:id": "assignment.getMine",
  "PUT teacher/assignments/:id": "assignment.save",
  "GET teacher/assignments/:id/similarity": "assignment.similarity",
  "POST teacher/assignments/:id/transition": "assignment.transition",
  "POST teacher/assignments/:id/copy": "assignment.copy",
  "GET teacher/assignment-items/:itemId/work/:userId": "assignment.work",
  "PUT teacher/assignment-items/:itemId/grades/:userId": "assignment.grade",
  "GET attempts/:id": "assessment.attempt",
  "PUT attempts/:id/answers": "assessment.saveAnswers",
  "POST attempts/:id/submit": "assessment.submitAttempt",
  "GET teacher/attempts/:id": "assessment.teacherAttempt",
  "GET teacher/quizzes": "assessment.listQuizzes",
  "POST teacher/quizzes": "assessment.createQuiz",
  "POST teacher/quizzes/:id/copy": "assessment.copyQuiz",
  "GET teacher/quizzes/:id": "assessment.getQuiz",
  "PUT teacher/quizzes/:id": "assessment.saveQuiz",
  "POST teacher/quizzes/:id/share": "assessment.shareQuiz",
  "DELETE teacher/quizzes/:id": "assessment.removeQuiz",
  "GET exams/:id": "assessment.lobby",
  "POST exams/:id/attempts": "assessment.startExam",
  "POST teacher/classrooms/:id/exams": "assessment.createExam",
  "GET teacher/exams/:id": "assessment.getExam",
  "PUT teacher/exams/:id": "assessment.saveExam",
  "GET teacher/exams/:id/similarity": "assessment.examSimilarity",
  "POST teacher/exams/:id/transition": "assessment.moveExam",
  "POST teacher/exams/:id/copy": "assessment.copyExam",
  "GET contests": "contest.list",
  "GET catalog/contests": "contest.open",
  "GET contests/:id": "contest.get",
  "POST contests/:id/join": "contest.join",
  "GET teacher/contests": "contest.listMine",
  "POST teacher/contests": "contest.create",
  "GET teacher/contests/:id": "contest.getMine",
  "PUT teacher/contests/:id": "contest.save",
  "GET teacher/contests/:id/similarity": "contest.similarity",
  "POST teacher/contests/:id/transition": "contest.move",
  "POST teacher/contests/:id/copy": "contest.copy",
  "GET papers": "paper.list",
  "GET papers/:id": "paper.get",
  "POST papers/:id/trials": "paper.start",
  "GET trials/:id": "paper.trial",
  "POST trials/:id/finish": "paper.finish",
  "GET teacher/papers": "paper.listAll",
  "POST teacher/papers": "paper.create",
  "GET teacher/papers/:id": "paper.draft",
  "PUT teacher/papers/:id": "paper.save",
  "POST teacher/papers/:id/transition": "paper.move",
  "GET me/notifications": "notification.list",
  "POST me/notifications/read": "notification.readAll",
  "POST me/notifications/:id/read": "notification.read",
  "GET me/achievements": "achievement.mine",
  "GET me/progress": "achievement.progress",
  "PUT me/daily-goal": "achievement.saveGoal",
  "GET leaderboards": "achievement.leaderboard",
  "GET posts": "community.posts",
  "GET posts/:id": "community.post",
  "PUT posts/:id/like": "community.like",
  "GET comments": "community.comments",
  "GET comments/recent": "community.recent",
  "POST comments": "community.comment",
  "DELETE comments/:id": "community.removeComment",
  "GET teacher/posts": "community.ownPosts",
  "POST teacher/posts": "community.createPost",
  "GET teacher/posts/:id": "community.ownPost",
  "PUT teacher/posts/:id": "community.savePost",
  "DELETE teacher/posts/:id": "community.removePost",
  "POST uploads": "stream:files.upload",
  "POST admin/subjects": "library.createSubject",
  "PUT admin/subjects": "library.orderSubjects",
  "PUT admin/subjects/:subject": "library.saveSubject",
  "DELETE admin/subjects/:subject": "library.removeSubject",
  "GET admin/users": "admin.users",
  "GET admin/users/:id": "admin.user",
  "PUT admin/users/:id/status": "admin.setStatus",
  "PUT admin/users/:id/roles": "admin.setRoles",
  "POST admin/users/:id/xp": "admin.adjustXp",
  "POST admin/users/:id/reset-mail": "admin.sendReset",
  "DELETE admin/users/:id/nickname": "admin.clearNickname",
  "DELETE admin/users/:id/avatar": "admin.clearAvatar",
  "POST admin/users/:id/erase": "admin.erase",
  "GET admin/audit-logs": "admin.auditLogs",
  "GET admin/report": "admin.report",
  "GET assistant": "assistant.status",
  "POST assistant/messages": "assistant.ask",
  "POST assistant/submissions/:id/hint": "assistant.submissionHint",
  "POST teacher/drafts": "assistant.draft",
  "GET admin/assistant": "assistant.settings",
  "PUT admin/assistant": "assistant.save",
  "DELETE admin/assistant/key": "assistant.removeKey",
  "GET admin/assistant/models": "assistant.models",
  "POST admin/assistant/test": "assistant.test",
  "GET admin/judge": "judge.monitor",
  "POST admin/submissions/:id/rejudge": "judge.rejudge",
  "GET teacher/desk": "teaching.desk",
  "GET teacher/courses": "teaching.listCourses",
  "POST teacher/courses": "teaching.createCourse",
  "GET teacher/courses/:id": "teaching.getCourse",
  "PATCH teacher/courses/:id": "teaching.updateCourse",
  "POST teacher/courses/:id/transition": "teaching.transition",
  "POST teacher/courses/:id/modules": "teaching.addModule",
  "PUT teacher/courses/:id/outline": "teaching.saveOutline",
  "PATCH teacher/modules/:id": "teaching.renameModule",
  "DELETE teacher/modules/:id": "teaching.removeModule",
  "POST teacher/modules/:id/lessons": "teaching.addLesson",
  "GET teacher/lessons/:id": "teaching.getLesson",
  "PUT teacher/lessons/:id": "teaching.updateLesson",
  "DELETE teacher/lessons/:id": "teaching.removeLesson",
};

export function gatewayService({ config }: Dependencies, traffic: Traffic): ServiceSchema {
  return {
    name: "gateway",
    mixins: [ApiGateway as unknown as ServiceSchema],
    settings: {
      ip: config.API_HOST,
      port: config.API_PORT,
      use: [traffic.middleware],
      cors: {
        origin: config.WEB_ORIGIN,
        methods: ["GET", "POST", "PUT", "PATCH", "DELETE"],
        credentials: true,
      },
      // Lỗi được ghi ở onError kèm requestId.
      log4XXResponses: false,
      // Mặc định thư viện ghi tham số ở mức debug, tức là ghi cả mật khẩu.
      logRequestParams: null,
      routes: [
        {
          path: "/api/v1",
          // Chỉ những alias khai báo ở đây mới gọi được từ ngoài.
          mappingPolicy: "restrict",
          aliases: ALIASES,
          bodyParsers: { json: { strict: true, limit: "1mb" } },
          onBeforeCall(
            ctx: Context<unknown, Meta>,
            _route: unknown,
            req: IncomingMessage,
            res: ServerResponse,
          ) {
            ctx.meta.client = readClient(req, config.TRUST_PROXY_HOPS);
            res.setHeader("X-Content-Type-Options", "nosniff");
            res.setHeader("Cache-Control", "no-store");
          },
        },
      ],
      onError(this: Service, req: GatewayRequest, res: ServerResponse, error: unknown) {
        const { status, body } = toApiError(error, req.$ctx?.requestID ?? randomUUID());
        if (status === 500) {
          const { requestId } = body.error;
          this.logger.error({ requestId, error: toLogError(error) }, "Lỗi không lường trước");
        }
        res.writeHead(status, {
          "Content-Type": "application/json; charset=utf-8",
          "X-Content-Type-Options": "nosniff",
          "Cache-Control": "no-store",
        });
        res.end(JSON.stringify(body));
      },
    } as ServiceSettingSchema,
  };
}
