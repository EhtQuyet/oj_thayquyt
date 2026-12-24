import type { TeacherCourse } from "@thayquyt/contracts";

export interface CourseGap {
  pane: "muc-luc" | "gioi-thieu";
  message: string;
}

/** Cùng tiêu chí với API khi gửi duyệt. Ở đây chỉ để báo sớm, API vẫn là nơi quyết định. */
export function readiness(course: TeacherCourse): CourseGap[] {
  const { modules, summary, description, outcomes } = course;
  const lessons = modules.flatMap((m) => m.lessons);
  const emptyModule = modules.find((m) => m.lessons.length === 0);
  const emptyLesson = lessons.find((l) => l.blockCount === 0);
  const gaps: CourseGap[] = [];
  if (modules.length === 0) gaps.push({ pane: "muc-luc", message: "Thêm chương đầu tiên." });
  if (emptyModule) {
    gaps.push({ pane: "muc-luc", message: `Thêm bài vào chương "${emptyModule.title}".` });
  }
  if (emptyLesson) {
    gaps.push({ pane: "muc-luc", message: `Ghép nội dung cho bài "${emptyLesson.title}".` });
  }
  if (!summary) gaps.push({ pane: "gioi-thieu", message: "Viết một câu tóm tắt." });
  if (!description) gaps.push({ pane: "gioi-thieu", message: "Viết mô tả khoá." });
  if (outcomes.length === 0) {
    gaps.push({ pane: "gioi-thieu", message: "Ghi học xong làm được gì." });
  }
  return gaps;
}
