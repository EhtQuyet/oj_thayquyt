import { fireEvent, render, screen } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { vi } from "vitest";
import { restoreSession } from "./lib/session.ts";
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
      displayName: "Cô An",
      roles: [role],
      student: null,
    },
  });
type Handler = (body: unknown) => Response;
/** Các request của lần open gần nhất. */
export let calls: { route: string; body: unknown }[] = [];
/** Mở một trang với API giả; request chưa khai báo làm test hỏng. */
export async function open(path: string, handlers: Record<string, Handler>) {
  calls = [];
  const all: Record<string, Handler> = {
    "POST /auth/refresh": () => fail(401, "UNAUTHENTICATED"),
    "GET /catalog/education-levels": () => ok([{ id: uid(11), ...level }]),
    "GET /auth/options": () => ok({ googleClientId: null }),
    "GET /judge/status": () => ok({ online: true }),
    "GET /teacher/desk": () => ok({ grading: 0, courses: 0, problems: 0, scratch: 0 }),
    "GET /assistant": () => ok({ ready: false, dailyLimit: 0, remaining: 0 }),
    "GET /me/notifications": () => ok([], { meta: { unread: 0 } }),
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
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(<RouterProvider router={router} />);
  return router;
}
export const type = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
export const press = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
