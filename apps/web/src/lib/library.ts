import {
  type CreateDocumentBody,
  documentListResponseSchema,
  finishedGameResponseSchema,
  gameRoundResponseSchema,
  gamesResponseSchema,
  masteryResponseSchema,
  practiceListResponseSchema,
  questionReviewResponseSchema,
  reviewedResponseSchema,
  type SaveDocumentBody,
  type ShareAction,
  type StartGameBody,
  startedResponseSchema,
  type Subject,
  subjectsResponseSchema,
  type SaveSubjectBody,
  type SubjectBody,
  teacherDocumentsResponseSchema,
} from "@thayquyt/contracts";
import { type Method, request } from "./api.ts";
import { authorized } from "./session.ts";

const desk = async (method: Method, path = "", body?: unknown) =>
  (await authorized(`/teacher/documents${path}`, teacherDocumentsResponseSchema, { method, body }))
    .data;

export const library = {
  subjects: async () => (await request("/catalog/subjects", subjectsResponseSchema)).data,
  /** Đã đăng nhập thì kèm điểm của mình. */
  practice: async (subject: Subject, signedIn: boolean) => {
    const path = `/catalog/practice?subject=${subject}`;
    const ask = signedIn ? authorized : request;
    return (await ask(path, practiceListResponseSchema, { method: "GET" })).data;
  },
  start: async (quizId: string) =>
    (await authorized(`/practice/${quizId}/attempts`, startedResponseSchema, { method: "POST" }))
      .data.id,
  /** Các câu làm sai tới hạn ôn của một môn. */
  review: async (subject: Subject) =>
    (
      await authorized(`/me/reviews?subject=${subject}`, questionReviewResponseSchema, {
        method: "GET",
      })
    ).data,
  /** Bản đồ kiến thức; bỏ trống lớp thì máy chủ chọn lớp em đang học. */
  mastery: async (subject: Subject, grade: number | null) => {
    const query = new URLSearchParams({ subject, ...(grade && { grade: String(grade) }) });
    return (await authorized(`/me/mastery?${query}`, masteryResponseSchema, { method: "GET" }))
      .data;
  },
  answerReview: async (questionId: string, answer: string[]) =>
    (
      await authorized(`/me/reviews/${questionId}`, reviewedResponseSchema, {
        method: "POST",
        body: { answer },
      })
    ).data,
  documents: async (subject: Subject, signal?: AbortSignal) =>
    (await request(`/catalog/documents?subject=${subject}`, documentListResponseSchema, { signal }))
      .data,
};

export const games = {
  list: async (subject: Subject) =>
    (await authorized(`/me/games?subject=${subject}`, gamesResponseSchema, { method: "GET" })).data,
  start: async (body: StartGameBody) =>
    (await authorized("/me/games", gameRoundResponseSchema, { method: "POST", body })).data,
  /** `answers`: lần chọn đầu tiên của từng câu, để máy chủ chấm lại. */
  finish: async (id: string, answers: Record<string, string>) =>
    (
      await authorized(`/me/games/${id}/finish`, finishedGameResponseSchema, {
        method: "POST",
        body: { answers },
      })
    ).data,
};

const admin = async (method: Method, path = "", body?: unknown) =>
  (await authorized(`/admin/subjects${path}`, subjectsResponseSchema, { method, body })).data;
export const subjectDesk = {
  create: (body: SubjectBody) => admin("POST", "", body),
  save: (subject: Subject, body: SaveSubjectBody) => admin("PUT", `/${subject}`, body),
  order: (subjects: Subject[]) => admin("PUT", "", { subjects }),
  remove: (subject: Subject) => admin("DELETE", `/${subject}`),
};

export const documentDesk = {
  list: () => desk("GET"),
  create: (body: CreateDocumentBody) => desk("POST", "", body),
  save: (id: string, body: SaveDocumentBody) => desk("PUT", `/${id}`, body),
  share: (id: string, action: ShareAction) => desk("POST", `/${id}/share`, { action }),
  remove: (id: string) => desk("DELETE", `/${id}`),
};
