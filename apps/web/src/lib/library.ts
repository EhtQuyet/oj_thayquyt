import {
  type AnswerJourneyBody,
  type CreateDocumentBody,
  documentListResponseSchema,
  finishedGameResponseSchema,
  gameRoundResponseSchema,
  gamesResponseSchema,
  journeyAnsweredResponseSchema,
  journeyResponseSchema,
  journeyRunResponseSchema,
  journeySummariesResponseSchema,
  journeyWalletResponseSchema,
  type DailyTask,
  type PetFood,
  petHomeResponseSchema,
  type PetItem,
  type PetSpecies,
  journeyWorldResponseSchema,
  teacherJourneyResponseSchema,
  type CreateJourneyBody,
  type SaveJourneyBody,
  masteryResponseSchema,
  practiceListResponseSchema,
  questionReviewResponseSchema,
  reviewedResponseSchema,
  type SaveDocumentBody,
  type ShareAction,
  type StartGameBody,
  shareResponseSchema,
  startedResponseSchema,
  type Subject,
  subjectsResponseSchema,
  type SaveSubjectBody,
  type SubjectBody,
  teacherDocumentsResponseSchema,
} from "@thayquyt/contracts";
import { type Method, orNull, request } from "./api.ts";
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

export const journey = {
  list: async (subject: Subject) =>
    (
      await authorized(`/me/journey?subject=${subject}`, journeyResponseSchema, {
        method: "GET",
      })
    ).data,
  /** Vào ải: phát lượt mới, hoặc trả lại lượt đang dở. */
  start: async (levelId: string) =>
    (
      await authorized(`/me/journey/levels/${levelId}/runs`, journeyRunResponseSchema, {
        method: "POST",
      })
    ).data,
  read: async (runId: string) =>
    (
      await authorized(`/me/journey/runs/${runId}`, journeyRunResponseSchema, {
        method: "GET",
      })
    ).data,
  answer: async (runId: string, body: AnswerJourneyBody) =>
    (
      await authorized(`/me/journey/runs/${runId}/answers`, journeyAnsweredResponseSchema, {
        method: "POST",
        body,
      })
    ).data,
  /** Tóm tắt mọi chặng ở mọi môn. */
  world: async () =>
    (await authorized("/me/journey/world", journeyWorldResponseSchema, { method: "GET" })).data,
  wallet: async () =>
    (await authorized("/me/journey/wallet", journeyWalletResponseSchema, { method: "GET" })).data,
};

const home = async (method: Method, path = "", body?: unknown) =>
  (await authorized(`/me/pets${path}`, petHomeResponseSchema, { method, body })).data;
/** Nhà thú cưng. Việc nào cũng trả lại cả nhà sau khi đổi. */
export const pets = {
  home: () => home("GET"),
  adopt: (species: PetSpecies, name: string) => home("POST", "", { species, name }),
  save: (id: string, name: string, active: boolean) => home("PUT", `/${id}`, { name, active }),
  feed: (food: PetFood) => home("POST", "/food", { food }),
  buy: (item: PetItem) => home("POST", "/items", { item }),
  place: (item: PetItem, placed: boolean) => home("PUT", `/items/${item}`, { placed }),
  claim: (task: DailyTask) => home("POST", "/tasks", { task }),
};

const oneChapter = async (method: Method, path: string, body?: unknown) =>
  (await authorized(`/teacher/journey${path}`, teacherJourneyResponseSchema, { method, body }))
    .data;
/** Khu dựng chặng của giáo viên. */
export const journeyDesk = {
  list: async () =>
    (await authorized("/teacher/journey", journeySummariesResponseSchema, { method: "GET" })).data,
  create: (body: CreateJourneyBody) => oneChapter("POST", "", body),
  read: (id: string) => orNull(oneChapter("GET", `/${encodeURIComponent(id)}`)),
  save: (id: string, body: SaveJourneyBody) => oneChapter("PUT", `/${id}`, body),
  share: async (id: string, action: ShareAction) =>
    (
      await authorized(`/teacher/journey/${id}/share`, shareResponseSchema, {
        method: "POST",
        body: { action },
      })
    ).data,
  remove: async (id: string) =>
    (
      await authorized(`/teacher/journey/${id}`, journeySummariesResponseSchema, {
        method: "DELETE",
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
