import type { OutlineBody, TeacherCourse } from "@thayquyt/contracts";

const toOutline = ({ modules }: Pick<TeacherCourse, "modules">): OutlineBody["modules"] =>
  modules.map((m) => ({ id: m.id, lessonIds: m.lessons.map((l) => l.id) }));

/** Đổi chỗ một chương với chương liền kề. null khi đã ở đầu hoặc cuối. */
export function moveModule(
  course: Pick<TeacherCourse, "modules">,
  index: number,
  step: -1 | 1,
): OutlineBody | null {
  const modules = toOutline(course);
  const [moved, other] = [modules[index], modules[index + step]];
  if (!moved || !other) return null;
  modules[index] = other;
  modules[index + step] = moved;
  return { modules };
}

/** Đẩy một bài lên hoặc xuống. Tới mép chương thì bài sang chương kế bên. */
export function moveLesson(
  course: Pick<TeacherCourse, "modules">,
  m: number,
  l: number,
  step: -1 | 1,
): OutlineBody | null {
  const modules = toOutline(course);
  const from = modules[m]?.lessonIds;
  if (!from) return null;
  const [id] = from.splice(l, 1);
  if (!id) return null;
  const at = l + step;
  if (at >= 0 && at <= from.length) {
    from.splice(at, 0, id);
    return { modules };
  }
  const to = modules[m + step]?.lessonIds;
  if (!to) return null;
  if (step === 1) to.unshift(id);
  else to.push(id);
  return { modules };
}

/** Thả một bài vào khe `index` của chương đích. Khe đếm theo danh sách trước khi nhấc bài. */
export function placeLesson(
  course: Pick<TeacherCourse, "modules">,
  lessonId: string,
  moduleId: string,
  index: number,
): OutlineBody | null {
  const modules = toOutline(course);
  const from = modules.find((m) => m.lessonIds.includes(lessonId));
  const to = modules.find((m) => m.id === moduleId);
  if (!from || !to) return null;
  const old = from.lessonIds.indexOf(lessonId);
  if (from === to && (index === old || index === old + 1)) return null;
  from.lessonIds.splice(old, 1);
  to.lessonIds.splice(from === to && index > old ? index - 1 : index, 0, lessonId);
  return { modules };
}

/** Khoá học với thứ tự mới, để hiện ngay trong lúc chờ lưu. */
export function applyOutline(course: TeacherCourse, { modules }: OutlineBody): TeacherCourse {
  const lessons = new Map(course.modules.flatMap((m) => m.lessons).map((l) => [l.id, l]));
  const titles = new Map(course.modules.map((m) => [m.id, m.title]));
  return {
    ...course,
    modules: modules.map(({ id, lessonIds }) => ({
      id,
      title: titles.get(id) ?? "",
      lessons: lessonIds.flatMap((lessonId) => lessons.get(lessonId) ?? []),
    })),
  };
}
