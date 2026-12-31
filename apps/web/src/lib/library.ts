import {
  type CreateDocumentBody,
  documentListResponseSchema,
  practiceListResponseSchema,
  questionReviewResponseSchema,
  reviewedResponseSchema,
  type SaveDocumentBody,
  type ShareAction,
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
