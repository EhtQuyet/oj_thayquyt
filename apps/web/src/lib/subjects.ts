import { CODING_SUBJECT, gradesOf, type Subject, type SubjectInfo } from "@thayquyt/contracts";
import { useSyncExternalStore } from "react";
import { library } from "./library.ts";
import type { LoadState } from "./use-load.ts";

/**
 * Danh sách môn do quản trị đặt, tải một lần lúc mở trang. Khung ngoài đợi tải xong mới dựng nội dung
 * nên mọi trang bên trong gọi `subjectName` hay `subjectHome` lúc nào cũng có kết quả.
 */
let state: LoadState<SubjectInfo[]> = { status: "loading" };
const listeners = new Set<() => void>();
const set = (next: typeof state) => {
  state = next;
  for (const notify of listeners) notify();
};
let loadedAt = 0;
export const setSubjects = (list: SubjectInfo[]) => {
  loadedAt = Date.now();
  set({ status: "ready", data: list });
};
export async function loadSubjects() {
  try {
    setSubjects(await library.subjects());
  } catch {
    // Đã có danh sách thì giữ bản cũ còn hơn mất cả trang.
    if (state.status !== "ready") set({ status: "error" });
  }
}
const STALE_MS = 60_000;
/** Trang hiện số bài của từng môn gọi khi mở, để số không cũ quá một phút. */
export function refreshSubjects() {
  if (Date.now() - loadedAt > STALE_MS) void loadSubjects();
}
const subscribe = (notify: () => void) => {
  listeners.add(notify);
  return () => void listeners.delete(notify);
};
export const useSubjects = () => useSyncExternalStore(subscribe, () => state);

const all = () => (state.status === "ready" ? state.data : []);
export const subjectInfo = (code: Subject) => all().find((s) => s.subject === code);
/** Các môn đang mở, theo thứ tự quản trị xếp. */
export const openSubjects = () => all().filter((s) => s.open);
export const subjectBySlug = (slug: string) => openSubjects().find((s) => s.slug === slug);

/** Hình và màu của môn; môn đã xoá thì dùng mặc định. */
export const subjectLook = (code: Subject) => {
  const { icon = "book", color = "blue", mark = "" } = subjectInfo(code) ?? {};
  return { icon, color, mark } as const;
};

export const subjectName = (code: Subject) => subjectInfo(code)?.name ?? code;
/** Khu riêng của môn. Khu Tin học có đường dẫn cố định vì nhiều liên kết trỏ thẳng vào. */
export const CODING_HOME = "/tin-hoc";
export const subjectHome = (code: Subject) =>
  code === CODING_SUBJECT ? CODING_HOME : `/${subjectInfo(code)?.slug ?? ""}`;
/** Tin học luyện bằng máy chấm code, các môn khác luyện bằng trắc nghiệm. */
export const quizPath = (code: Subject) =>
  `${subjectHome(code)}/${code === CODING_SUBJECT ? "trac-nghiem" : "luyen-tap"}`;

export const reviewPath = (code: Subject) => `${subjectHome(code)}/on-cau-sai`;

/** Bản đồ kiến thức của môn. */
export const masteryPath = (code: Subject) => `${subjectHome(code)}/ban-do`;

/** Trò chơi tiểu học của môn. */
export const gamesPath = (code: Subject) => `${subjectHome(code)}/tro-choi`;

/** Game "Hành trình chinh phục kiến thức" là một thế giới riêng, không nằm trong khu của môn nào. */
export const WORLD_PATH = "/hanh-trinh";
/** Các chặng của một môn trong game. */
export const journeyPath = (code: Subject) => `${WORLD_PATH}${subjectHome(code)}`;

type Counts = Pick<SubjectInfo, "courses" | "problems" | "practice" | "documents">;
const exercises = (c: Counts) => c.problems + c.practice;
export const isEmpty = (c: Counts) => c.courses + exercises(c) + c.documents === 0;
/** "6 khoá học, 39 bài luyện, 2 tài liệu", bỏ thứ chưa có. */
export const countText = (c: Counts) =>
  isEmpty(c)
    ? "Đang soạn, chưa có bài nào"
    : [
        [c.courses, "khoá học"],
        [exercises(c), "bài luyện"],
        [c.documents, "tài liệu"],
      ]
        .filter(([n]) => n !== 0)
        .map(([n, unit]) => `${n} ${unit}`)
        .join(", ");

/** Để chọn trong biểu mẫu. */
export const subjectOptions = () =>
  openSubjects().map(({ subject, name }) => ({ value: subject, label: name }));
/** Môn có trên URL hay trong biểu mẫu; giá trị lạ coi như chưa chọn. */
export const readSubject = (value: unknown): Subject | null =>
  openSubjects().find((s) => s.subject === value)?.subject ?? null;

/** "Toán lớp 9", "Toán" khi dùng chung cho cả cấp. */
export const subjectLine = ({ subject, grade }: { subject: Subject; grade: number | null }) =>
  grade === null ? subjectName(subject) : `${subjectName(subject)} lớp ${grade}`;

const EVERY_GRADE = Array.from({ length: 12 }, (_, i) => i + 1);
/** Các lớp để chọn. Biết cấp học rồi thì chỉ còn các lớp của cấp đó. */
export const gradeOptions = (level?: string) =>
  (level === undefined ? EVERY_GRADE : gradesOf(level)).map((grade) => ({
    value: String(grade),
    label: `Lớp ${grade}`,
  }));
