import {
  type CourseAction,
  type CreateProblemInput,
  type LanguageCode,
  problemDetailResponseSchema,
  problemListResponseSchema,
  type SaveProblemBody,
  teacherProblemResponseSchema,
  teacherProblemsResponseSchema,
} from "@thayquyt/contracts";
import { type Method, orNull, request } from "./api.ts";
import { authorized } from "./session.ts";

export const LANGUAGE_CODES: Record<LanguageCode, string> = { cpp17: "C++17", python3: "Python 3" };
export const FILE_NAMES: Record<LanguageCode, string> = { cpp17: "main.cpp", python3: "main.py" };

export const seconds = (ms: number) => `${(ms / 1000).toLocaleString("vi-VN")} giây`;

export const practice = {
  list: (query: URLSearchParams, signal?: AbortSignal) =>
    request(`/problems?${query}`, problemListResponseSchema, { signal }),
  /** null khi bài không tồn tại hoặc chưa xuất bản. */
  problem: async (slug: string, signal?: AbortSignal) => {
    const path = `/problems/${encodeURIComponent(slug)}`;
    return (await orNull(request(path, problemDetailResponseSchema, { signal })))?.data ?? null;
  },
};

const problem = async (method: Method, path: string, body?: unknown) =>
  (await authorized(`/teacher/problems${path}`, teacherProblemResponseSchema, { method, body }))
    .data;

export const problemBank = {
  list: async () =>
    (await authorized("/teacher/problems", teacherProblemsResponseSchema, { method: "GET" })).data,
  create: (body: CreateProblemInput) => problem("POST", "", body),
  get: (id: string) => problem("GET", `/${id}`),
  save: (id: string, body: SaveProblemBody) => problem("PUT", `/${id}`, body),
  transition: (id: string, action: CourseAction, note?: string) =>
    problem("POST", `/${id}/transition`, { action, note }),
};
