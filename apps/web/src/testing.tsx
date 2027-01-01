import type { SubjectInfo } from "@thayquyt/contracts";
import { fireEvent, render, screen } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { vi } from "vitest";
import { restoreSession } from "./lib/session.ts";
import { loadSubjects } from "./lib/subjects.ts";
import { routes } from "./routes.tsx";

export const uid = (n: number) => `0b8f6f0e-3c43-4c3b-9d53-0a4b2f7f1f${n}`;
export const level = { code: "thcs", name: "THCS" };
export const ok = (data: unknown, extra = {}) => Response.json({ data, ...extra });
export const fail = (status: number, code: string, message = code, details: unknown[] = []) =>
  Response.json({ error: { code, message, details, requestId: "r1" } }, { status });
export const session = (role: string) =>
  ok({
    accessToken: "t",
    user: {
      id: uid(10),
      email: "gv@example.test",
      emailVerified: true,
      emailNotices: true,
      avatar: null,
      displayName: "Cô An",
      roles: [role],
      student: null,
    },
  });
const day = (i: number) => new Date(Date.UTC(2026, 11, 12 + i)).toISOString().slice(0, 10);
/** 14 ngày, hôm nay là ngày cuối và đã xong một việc. */
export const progress = {
  goal: 2,
  streak: 1,
  bestStreak: 4,
  days: Array.from({ length: 14 }, (_, i) => ({ day: day(i), count: i === 13 ? 1 : 0 })),
  missions: [],
  ratings: [],
};
const subject = (code: string, name: string, slug: string, more = {}): SubjectInfo => ({
  subject: code,
  name,
  slug,
  summary: "",
  color: "blue",
  icon: "book",
  mark: "",
  cover: null,
  open: true,
  courses: 0,
  problems: 0,
  practice: 0,
  documents: 0,
  ...more,
});
export const subjects = [
  subject("informatics", "Tin học", "tin-hoc", { courses: 2, problems: 39, summary: "C++" }),
  subject("math", "Toán", "toan", { practice: 1, documents: 1, summary: "Đại số, hình học" }),
  subject("physics", "Vật lí", "vat-li"),
  subject("chemistry", "Hoá học", "hoa-hoc"),
];
type Handler = (body: unknown) => Response;
/** Các request của lần open gần nhất. */
export let calls: { route: string; body: unknown }[] = [];
/** Mở một trang với API giả; request chưa khai báo làm test hỏng. */
export async function open(path: string, handlers: Record<string, Handler>) {
  calls = [];
  const all: Record<string, Handler> = {
    "POST /auth/refresh": () => fail(401, "UNAUTHENTICATED"),
    "GET /catalog/education-levels": () => ok([{ id: uid(11), ...level }]),
    "GET /catalog/subjects": () => ok(subjects),
    "GET /auth/options": () => ok({ googleClientId: null }),
    "GET /judge/status": () => ok({ online: true }),
    "GET /teacher/desk": () =>
      ok({ grading: 0, courses: 0, problems: 0, scratch: 0, quizzes: 0, documents: 0 }),
    "GET /assistant": () => ok({ ready: false, dailyLimit: 0, remaining: 0 }),
    "GET /me/notifications": () => ok([], { meta: { unread: 0 } }),
    "GET /me/progress": () => ok(progress),
    "GET /me/reviews?": () =>
      ok({ due: 0, waiting: 0, known: 0, nextOn: null, items: [], images: {} }),
    "GET /me/problems/next": () => ok(null),
    "GET /me/pets": () => ok({ coins: 0, pets: [], items: [], tasks: [], asleep: false }),
    "GET /me/journey/wallet": () => ok({ xp: 0, stars: 0, coins: 0 }),
    "GET /me/classrooms": () => ok([]),
    "GET /teacher/classrooms": () => ok([]),
    "GET /posts?": () => ok([], { meta: { page: 1, pageSize: 10, total: 0 } }),
    "GET /comments/recent": () => ok([]),
    "GET /catalog/contests": () => ok({ items: [], serverNow: "2026-12-25T03:00:00.000Z" }),
    "GET /contests": () => ok({ items: [], serverNow: "2026-12-25T03:00:00.000Z" }),
    "GET /leaderboards": () => ok({ since: null, rows: [], me: null }),
    ...handlers,
  };
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    const route = `${init.method} ${url.replace("/api/v1", "")}`;
    const body: unknown = typeof init.body === "string" ? JSON.parse(init.body) : undefined;
    calls.push({ route, body });
    const handler = all[route];
    if (!handler) throw new Error(`Test chưa khai báo ${route}`);
    return handler(body);
  });
  await restoreSession();
  await loadSubjects();
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(<RouterProvider router={router} />);
  return router;
}
export const type = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
export const press = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
