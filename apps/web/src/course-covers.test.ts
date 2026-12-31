import { expect, test } from "vitest";
import { defaultCover } from "./lib/course-covers.ts";

test("bìa mặc định chọn theo tên khoá, rồi ngôn ngữ, rồi môn", () => {
  const coding = (title: string, language: "cpp" | "python" | "scratch" | null) =>
    defaultCover(title, "informatics", language);
  expect(coding("C++ Cơ bản", "cpp")).toBe("/bia/cpp.webp");
  expect(coding("Python cho người mới bắt đầu", "python")).toBe("/bia/python.webp");
  expect(coding("Tìm kiếm nhị phân", "cpp")).toBe("/bia/thuat-toan.webp");
  expect(coding("Sắp xếp lại nhà cửa", "scratch")).toBe("/bia/scratch.webp");
  expect(coding("Bồi dưỡng HSG lớp 9", "cpp")).toBe("/bia/contest.webp");
  expect(coding("Ôn thi tốt nghiệp THPT môn Tin học", null)).toBe("/bia/luyen-de.webp");
  expect(coding("Gõ mười ngón", null)).toBe("/bia/tin-hoc.webp");
  expect(defaultCover("Ôn thi vào lớp 10 môn Toán", "math", null)).toBe("/bia/luyen-de.webp");
  expect(defaultCover("Đồ thị hàm số bậc nhất", "math", null)).toBe("/bia/mac-dinh.webp");
});
