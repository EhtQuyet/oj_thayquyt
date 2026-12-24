import { cleanup, screen, within } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { CONTACT } from "./lib/contact.ts";
import { open } from "./testing.tsx";

const blank = { ...CONTACT };
afterEach(() => {
  cleanup();
  Object.assign(CONTACT, blank);
  vi.unstubAllGlobals();
});

test("chân trang chỉ hiện mục liên hệ đã điền", async () => {
  Object.assign(CONTACT, { emails: [], phones: ["0900 000 000"], address: "", pages: [] });
  await open("/dang-nhap", {});
  const contact = within(await screen.findByRole("region", { name: "Liên hệ" }));
  const phone = contact.getByRole("link", { name: /0900 000 000/ });
  expect(phone.getAttribute("href")).toBe("tel:0900000000");
  expect(contact.getAllByRole("listitem")).toHaveLength(1);
});

test("chưa có thông tin nào thì không có mục Liên hệ", async () => {
  Object.assign(CONTACT, { emails: [], phones: [], address: "", pages: [] });
  await open("/dang-nhap", {});
  await screen.findByRole("contentinfo");
  expect(screen.queryByRole("region", { name: "Liên hệ" })).toBeNull();
});
