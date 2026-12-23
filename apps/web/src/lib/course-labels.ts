import type { CourseStatus, Difficulty, Language, LessonType } from "@thayquyt/contracts";

export const LANGUAGES: Record<Language, string> = {
  scratch: "Scratch",
  cpp: "C++",
  python: "Python",
};
export const DIFFICULTIES: Record<Difficulty, string> = {
  basic: "Cơ bản",
  intermediate: "Trung bình",
  advanced: "Nâng cao",
};
export const LESSON_TYPES: Record<LessonType, string> = {
  theory: "Lý thuyết",
  practice: "Thực hành",
};
export const STATUSES: Record<CourseStatus, string> = {
  draft: "Đang soạn",
  review: "Chờ duyệt",
  published: "Đang trên kệ",
  archived: "Đã cất",
};

export function duration(minutes: number): string {
  if (minutes < 60) return `${minutes} phút`;
  const rest = minutes % 60;
  return `${Math.floor(minutes / 60)} giờ${rest ? ` ${rest} phút` : ""}`;
}

export const options = <T extends string>(labels: Record<T, string>) =>
  Object.entries<string>(labels).map(([value, label]) => ({ value, label }));
