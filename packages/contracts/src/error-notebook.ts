import { z } from "zod";
import { codeLanguageSchema } from "./judge.ts";
import { topicSchema } from "./topics.ts";

export const practiceErrors = [
  "COMPILATION_ERROR",
  "WRONG_ANSWER",
  "TIME_LIMIT",
  "MEMORY_LIMIT",
  "RUNTIME_ERROR",
] as const;
export const practiceErrorSchema = z.enum(practiceErrors);
export type PracticeError = z.infer<typeof practiceErrorSchema>;
export const hintSteps = [1, 2, 3] as const;
export const hintStepSchema = z.literal(hintSteps);
export type HintStep = z.infer<typeof hintStepSchema>;
export const errorNotebookPath = "/tin-hoc/so-tay-loi-sai";

export const submissionHintInputSchema = z.object({ id: z.uuid(), step: hintStepSchema });
export const submissionHintSchema = z.object({
  text: z.string(),
  source: z.enum(["ai", "guide"]),
});
export type SubmissionHint = z.infer<typeof submissionHintSchema>;
export const submissionHintResponseSchema = z.object({
  /** `remaining` là null khi lần mở này không đụng tới lượt hỏi. */
  data: submissionHintSchema.extend({ remaining: z.number().int().nonnegative().nullable() }),
});

export const errorNotebookResponseSchema = z.object({
  data: z.array(
    z.object({
      submissionId: z.uuid(),
      slug: z.string(),
      title: z.string(),
      problemOpen: z.boolean(),
      languageCode: codeLanguageSchema,
      verdict: practiceErrorSchema,
      topics: z.array(topicSchema),
      occurrences: z.number().int().positive(),
      latestAt: z.iso.datetime(),
      solvedAfter: z.boolean(),
    }),
  ),
});
export type NotebookError = z.infer<typeof errorNotebookResponseSchema>["data"][number];
export const ERROR_NOTEBOOK_LIMIT = 60;
