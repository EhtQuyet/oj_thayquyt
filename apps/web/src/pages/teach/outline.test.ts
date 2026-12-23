import { expect, test } from "vitest";
import { moveLesson, moveModule } from "./outline.ts";

const lesson = (id: string) =>
  ({ id, title: id, type: "theory", durationMinutes: 5, blockCount: 1 }) as const;
const course = {
  modules: [
    { id: "A", title: "A", lessons: [lesson("a1"), lesson("a2")] },
    { id: "B", title: "B", lessons: [lesson("b1")] },
  ],
};
const show = (outline: ReturnType<typeof moveModule>) =>
  outline && outline.modules.map((m) => `${m.id}:${m.lessonIds.join(",")}`).join(" ");

test("bài đổi chỗ trong chương và sang chương kế bên khi tới mép", () => {
  expect(show(moveLesson(course, 0, 0, 1))).toBe("A:a2,a1 B:b1");
  expect(show(moveLesson(course, 0, 1, 1))).toBe("A:a1 B:a2,b1");
  expect(show(moveLesson(course, 1, 0, -1))).toBe("A:a1,a2,b1 B:");
  expect(moveLesson(course, 0, 0, -1)).toBeNull();
  expect(moveLesson(course, 1, 0, 1)).toBeNull();
});

test("chương mang theo bài của nó và dừng ở hai đầu", () => {
  expect(show(moveModule(course, 0, 1))).toBe("B:b1 A:a1,a2");
  expect(moveModule(course, 0, -1)).toBeNull();
  expect(moveModule(course, 1, 1)).toBeNull();
});
