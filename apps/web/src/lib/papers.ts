import {
  type CreatePaperInput,
  type ExamAction,
  type PaperKind,
  paperResponseSchema,
  papersResponseSchema,
  type RoleCode,
  type SavePaperBody,
  teacherPaperResponseSchema,
  teacherPapersResponseSchema,
  type Trial,
  trialResponseSchema,
} from "@thayquyt/contracts";
import type { Method } from "./api.ts";
import { call, find } from "./classes.ts";

/** Chỉ để quyết định có hiện đường vào phần soạn đề hay không; API tự kiểm tra quyền. */
export const canCompile = (roles: RoleCode[]) =>
  roles.some((r) => r === "admin" || r === "content_editor" || r === "exam_manager");

export const PAPER_KINDS: Record<PaperKind, string> = {
  thcs: "HSG THCS",
  chuyen: "Vào 10 Chuyên Tin",
  thpt: "HSG THPT",
  quocgia: "HSG Quốc gia",
  tre: "Tin học trẻ",
  olympic: "Olympic",
  khac: "Đề khác",
};

/** Các loại có trong danh sách, xếp theo thứ tự cố định. */
export const kindsIn = (items: { kind: PaperKind }[]) =>
  (Object.keys(PAPER_KINDS) as PaperKind[]).filter((k) => items.some((p) => p.kind === k));
export const yearsIn = (items: { year: number }[]) =>
  [...new Set(items.map((p) => p.year))].toSorted((a, b) => b - a);

/** Lượt thi thử kèm độ lệch giữa giờ máy chủ và giờ máy này. */
export type LiveTrial = Trial & { skew: number };
export const skewOf = (serverNow: string) => Date.parse(serverNow) - Date.now();
const live = (trial: Trial): LiveTrial => ({ ...trial, skew: skewOf(trial.serverNow) });

/** Chưa đăng nhập vẫn xem được đề; máy chủ tự biết ai đang hỏi. */
export const papers = {
  list: () => call("GET", "/papers", papersResponseSchema),
  get: (id: string) => find(`/papers/${encodeURIComponent(id)}`, paperResponseSchema),
  start: (id: string) => call("POST", `/papers/${id}/trials`, trialResponseSchema),
  trial: async (id: string) => {
    const trial = await find(`/trials/${encodeURIComponent(id)}`, trialResponseSchema);
    return trial && live(trial);
  },
  finish: async (id: string) =>
    live(await call("POST", `/trials/${id}/finish`, trialResponseSchema)),
};

const desk = (method: Method, path: string, body?: unknown) =>
  call(method, `/teacher/papers${path}`, teacherPaperResponseSchema, body);
export const paperDesk = {
  list: () => call("GET", "/teacher/papers", teacherPapersResponseSchema),
  create: (body: CreatePaperInput) => desk("POST", "", body),
  get: (id: string) =>
    find(`/teacher/papers/${encodeURIComponent(id)}`, teacherPaperResponseSchema),
  save: (id: string, body: SavePaperBody) => desk("PUT", `/${id}`, body),
  move: (id: string, action: ExamAction) => desk("POST", `/${id}/transition`, { action }),
};
