import { expect, test } from "vitest";
import { place } from "./pieces.ts";

test("thả khối vào khe: lên, xuống, và thả lại chỗ cũ", () => {
  const list = ["a", "b", "c", "d"];
  expect(place(list, 0, 3).join("")).toBe("bcad");
  expect(place(list, 3, 0).join("")).toBe("dabc");
  expect(place(list, 1, 4).join("")).toBe("acdb");
  expect(place(list, 1, 1).join("")).toBe("abcd");
  expect(place(list, 1, 2).join("")).toBe("abcd");
  expect(list.join("")).toBe("abcd");
});
