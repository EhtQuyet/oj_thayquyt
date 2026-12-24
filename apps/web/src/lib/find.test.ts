import { expect, test } from "vitest";
import { matches } from "./find.ts";

test("tìm theo tên không cần gõ dấu và không cần đúng thứ tự", () => {
  expect(matches("Tổng hai số", "tong so")).toBe(true);
  expect(matches("Đếm đoạn con", "DEM doan")).toBe(true);
  expect(matches("Đếm đoạn con", "  ")).toBe(true);
  expect(matches("Tổng hai số", "tổng ba")).toBe(false);
});
