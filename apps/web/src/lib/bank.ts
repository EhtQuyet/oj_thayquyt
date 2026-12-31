import {
  bankResponseSchema,
  type BankItem,
  type DrawBody,
  drawResponseSchema,
  type QuestionImages,
  type QuestionTag,
  type QuizFromBankBody,
  quizResponseSchema,
  type Subject,
  tagsResponseSchema,
} from "@thayquyt/contracts";
import { call } from "./classes.ts";
import { authorized } from "./session.ts";

const AI_WAIT_MS = 130_000;

export const bankDesk = {
  list: (query: string) =>
    authorized(`/teacher/questions?${query}`, bankResponseSchema, { method: "GET" }),
  draw: (body: DrawBody) => call("POST", "/teacher/questions/draw", drawResponseSchema, body),
  create: (body: QuizFromBankBody) =>
    call("POST", "/teacher/questions/quiz", quizResponseSchema, body),
  tag: (tags: QuestionTag[]) =>
    call("PUT", "/teacher/questions/tags", tagsResponseSchema, { tags }),
  suggest: async (subject: Subject, questionIds: string[]) =>
    (
      await authorized("/teacher/questions/tags/suggest", tagsResponseSchema, {
        method: "POST",
        body: { subject, questionIds },
        timeoutMs: AI_WAIT_MS,
      })
    ).data,
};

/** Các câu lấy từ ngân hàng, kèm link ảnh của chúng. */
export interface Picked {
  items: BankItem[];
  images: QuestionImages;
}
