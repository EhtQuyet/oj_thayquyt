import type { TeacherCourse } from "@thayquyt/contracts";

export interface Check {
  name: string;
  ok: boolean;
  /** Việc cần làm khi đèn chưa sáng. */
  todo: string;
}

/** Cùng tiêu chí với API khi gửi duyệt. Ở đây chỉ để báo sớm, API vẫn là nơi quyết định. */
export function readiness(course: TeacherCourse): Check[] {
  const lessons = course.modules.flatMap((m) => m.lessons);
  const emptyModule = course.modules.find((m) => m.lessons.length === 0);
  const emptyLesson = lessons.find((l) => l.blockCount === 0);
  return [
    { name: "Tóm tắt", ok: course.summary !== "", todo: "Viết một câu tóm tắt." },
    { name: "Mô tả", ok: course.description !== "", todo: "Viết mô tả khoá." },
    {
      name: "Làm được gì",
      ok: course.outcomes.length > 0,
      todo: "Ghi học xong làm được gì.",
    },
    {
      name: "Chương",
      ok: course.modules.length > 0 && !emptyModule,
      todo: emptyModule ? `Thêm bài vào chương "${emptyModule.title}".` : "Thêm chương đầu tiên.",
    },
    {
      name: "Nội dung bài",
      ok: lessons.length > 0 && !emptyLesson,
      todo: emptyLesson ? `Ghép nội dung cho bài "${emptyLesson.title}".` : "Thêm bài đầu tiên.",
    },
  ];
}
