// Phải đứng đầu: các khuôn dữ liệu đọc cấu hình này ngay khi được nạp.
import "./zod-config.ts";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { createBrowserRouter, RouterProvider } from "react-router";
import "./index.css";
import { endSplash } from "./loading.tsx";
import { watchErrors } from "./lib/report-error.ts";
import { restoreSession } from "./lib/session.ts";
import { loadSubjects } from "./lib/subjects.ts";
import { routes } from "./routes.tsx";

const root = document.getElementById("root");
if (!root) throw new Error("Thiếu #root trong index.html");
watchErrors();
void Promise.allSettled([restoreSession(), loadSubjects()]).then(endSplash);
createRoot(root).render(
  <StrictMode>
    <RouterProvider router={createBrowserRouter(routes)} />
  </StrictMode>,
);
