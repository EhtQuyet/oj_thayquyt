import {
  type Checker,
  type CourseAction,
  type CreateProblemInput,
  type LanguageCode,
  problemDetailResponseSchema,
  problemListResponseSchema,
  type SaveProblemBody,
  type Topic,
  topicCountsResponseSchema,
  solutionResponseSchema,
  teacherProblemResponseSchema,
  teacherProblemsResponseSchema,
} from "@thayquyt/contracts";
import { projectText } from "@thayquyt/scratch";
import { type Method, orNull, request } from "./api.ts";
import { authorized } from "./session.ts";

export const LANGUAGE_CODES: Record<LanguageCode, string> = {
  cpp17: "C++17",
  python3: "Python 3",
  scratch3: "Scratch",
};
/** Thứ tự nằm ở topicSchema. */
export const TOPICS: Record<Topic, string> = {
  basics: "Nhập xuất, tính toán",
  branch: "Rẽ nhánh",
  loop: "Vòng lặp",
  math: "Số học",
  array: "Mảng",
  string: "Chuỗi ký tự",
  function: "Hàm và đệ quy",
  sort: "Sắp xếp và tìm kiếm",
  prefix: "Cộng dồn, hai con trỏ",
  greedy: "Tham lam",
  structure: "Cấu trúc dữ liệu",
  dp: "Quy hoạch động",
  graph: "Đồ thị",
};
export const FILE_NAMES: Record<LanguageCode, string> = {
  cpp17: "main.cpp",
  python3: "main.py",
  scratch3: "Scratch",
};
/** Bài nộp viết ra chữ. Dự án Scratch lưu dạng máy đọc, nên đổi thành từng dòng khối lệnh. */
export const readable = (language: LanguageCode | null, source: string) =>
  language === "scratch3" ? projectText(source) : source.trimEnd();

/** Cách so đáp án: tên cho người ra đề, và câu nói với học sinh (rỗng là không cần nói). */
export const CHECKERS: Record<Checker["mode"], { name: string; hint: string }> = {
  exact: {
    name: "Giống hệt",
    hint: "Chỉ bỏ qua khoảng trắng cuối dòng và dòng trống ở cuối. Hợp với hầu hết các bài.",
  },
  real: {
    name: "Số thực có sai số",
    hint: "Lệch trong mức cho phép vẫn đúng. Hai số nguyên thì vẫn phải bằng nhau.",
  },
  nocase: { name: "Không kể hoa thường", hint: "YES, Yes và yes như nhau." },
  lines: {
    name: "Không kể thứ tự dòng",
    hint: "In đủ các dòng là đúng, dòng nào trước cũng được.",
  },
  words: {
    name: "Không kể thứ tự số",
    hint: "In đủ các số hoặc từ là đúng, theo thứ tự nào cũng được, xuống dòng ở đâu cũng được.",
  },
};
export const tolerance = (digits: number) =>
  (10 ** -digits).toLocaleString("vi-VN", { maximumFractionDigits: 9 });
/** Câu ghi dưới phần Kết quả của đề. */
export function checkerNote({ mode, digits }: Checker): string {
  return {
    exact: "",
    real: `Số thực lệch không quá ${tolerance(digits)} so với đáp án vẫn được tính đúng. Với số lớn thì tính theo tỉ lệ.`,
    nocase: "Viết hoa hay viết thường đều được.",
    lines: "In các dòng theo thứ tự nào cũng được.",
    words: "In theo thứ tự nào cũng được, cách nhau bằng dấu cách hoặc xuống dòng.",
  }[mode];
}

export const seconds = (ms: number) => `${(ms / 1000).toLocaleString("vi-VN")} giây`;

export const practice = {
  topics: async (signal?: AbortSignal) =>
    (await request("/catalog/problem-topics", topicCountsResponseSchema, { signal })).data,
  list: (query: URLSearchParams, signal?: AbortSignal) =>
    request(`/problems?${query}`, problemListResponseSchema, { signal }),
  /** Cả kho đang mở bao nhiêu bài. */
  total: async (signal?: AbortSignal) =>
    (await practice.list(new URLSearchParams(), signal)).meta.total,
  /** null khi bài không tồn tại hoặc chưa xuất bản. */
  problem: async (slug: string, signal?: AbortSignal) => {
    const path = `/problems/${encodeURIComponent(slug)}`;
    return (await orNull(request(path, problemDetailResponseSchema, { signal })))?.data ?? null;
  },
  /** null khi chưa tới lúc xem. */
  solution: async (slug: string) =>
    (
      await authorized(`/problems/${encodeURIComponent(slug)}/solution`, solutionResponseSchema, {
        method: "GET",
      })
    ).data,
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
