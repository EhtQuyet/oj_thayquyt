import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { calls, ok, open, press, session } from "./testing.tsx";

const mount = vi.hoisted(() => vi.fn());
vi.mock("./file-view/pdf.ts", () => ({ mountPdf: mount }));

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const doc = (n: number, title: string, name: string) => ({
  id: `0190f6ad-0000-7000-8000-00000000000${n}`,
  title,
  description: "",
  subject: "math",
  grade: 9,
  file: {
    id: `0190f6ad-0000-7000-8000-00000000001${n}`,
    name,
    size: 67636,
    url: `http://kho.test/${name}`,
  },
  updatedAt: "2026-12-30T00:00:00.000Z",
});
const pdf = doc(1, "Công thức lớp 9", "cong-thuc.pdf");
const slides = doc(2, "Bài giảng căn thức", "bai-giang.pptx");
const stored = { [`GET ${pdf.file.url}`]: () => new Response(new Uint8Array([1])) };
const guest = {
  ...stored,
  "GET /catalog/documents?subject=math": () => ok([pdf, slides]),
};

test("bấm Xem thì mở trang của tài liệu, loại không xem được thì mời tải về", async () => {
  const router = await open("/toan/tai-lieu", guest);
  const row = within((await screen.findByText("Bài giảng căn thức")).closest("li") as HTMLElement);
  expect(row.getByRole("link", { name: /^Tải về/ }).getAttribute("href")).toBe(slides.file.url);
  row.getByRole("link", { name: /^Xem/ }).click();
  await waitFor(() => expect(router.state.location.pathname).toBe(`/toan/tai-lieu/${slides.id}`));
  expect(await screen.findByText(/Tệp PowerPoint chưa xem được trên web/)).toBeDefined();
  expect(screen.getByRole("link", { name: "Tải về" }).getAttribute("href")).toBe(slides.file.url);
});

test("mở PDF ngay trên trang, lỗi thì thử lại được", async () => {
  mount.mockRejectedValueOnce(new Error("tệp hỏng"));
  const zoom = vi.fn();
  mount.mockImplementation((_host, _bytes, onChange) => {
    onChange({ page: 1, pages: 3, zoom: 100 });
    return Promise.resolve({ zoom, destroy: vi.fn() });
  });
  await open(`/toan/tai-lieu/${pdf.id}`, guest);
  await screen.findByRole("alert");
  press("Thử lại");
  expect(await screen.findByText("Trang 1 trên 3")).toBeDefined();
  press("Phóng to");
  expect(zoom).toHaveBeenCalledWith(1);
});

test("người soạn xem được tài liệu chưa mở cho học sinh", async () => {
  mount.mockResolvedValue({ zoom: vi.fn(), destroy: vi.fn() });
  const desk = {
    ...stored,
    "POST /auth/refresh": () => session("teacher"),
    "GET /teacher/documents": () => ok([{ ...pdf, share: "private", own: true, author: "Cô An" }]),
  };
  await open(`/soan/tai-lieu/${pdf.id}`, desk);
  expect(await screen.findByRole("heading", { level: 1, name: pdf.title })).toBeDefined();
  expect(screen.getByRole("region", { name: `Xem ${pdf.title}` })).toBeDefined();
});

test("thêm tài liệu thì gửi mở cho học sinh luôn, mở hỏng vẫn giữ tài liệu vừa thêm", async () => {
  const made = { ...pdf, share: "private", own: true, author: "Cô An" };
  let share = () => ok([{ ...made, share: "review" }]);
  const desk = {
    "POST /auth/refresh": () => session("teacher"),
    "GET /teacher/documents": () => ok([]),
    "POST /uploads?purpose=lesson_file&name=cong-thuc.pdf": () => ok(pdf.file),
    "POST /teacher/documents": () => ok([made]),
    [`POST /teacher/documents/${pdf.id}/share`]: () => share(),
  };
  const add = async () => {
    await open("/soan/tai-lieu", desk);
    fireEvent.change(await screen.findByLabelText("Chọn tệp"), {
      target: { files: [new File(["%PDF-1"], "cong-thuc.pdf")] },
    });
    await screen.findByText("Đổi tệp khác");
    expect(screen.getByLabelText<HTMLInputElement>(/^Gửi duyệt ngay/).checked).toBe(true);
    press("Thêm tài liệu");
  };
  await add();
  expect(await screen.findByText("Chờ duyệt")).toBeDefined();
  expect(calls.at(-1)?.body).toEqual({ action: "open" });
  cleanup();

  share = () => new Response(null, { status: 502 });
  await add();
  expect(await screen.findByText("Chỉ mình bạn")).toBeDefined();
});
