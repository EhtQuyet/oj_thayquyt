import type { RouteObject } from "react-router";
import { PublicLayout } from "./layout.tsx";
import { DesignPage } from "./pages/design.tsx";
import { HomePage } from "./pages/home.tsx";
import { NotFoundPage } from "./pages/not-found.tsx";

/** Khu vực học sinh, giáo viên, admin thêm ở Phase 1 khi đã có đăng nhập và phân quyền. */
export const routes: RouteObject[] = [
  {
    element: <PublicLayout />,
    children: [
      { index: true, element: <HomePage /> },
      ...(import.meta.env.DEV ? [{ path: "giao-dien", element: <DesignPage /> }] : []),
      { path: "*", element: <NotFoundPage /> },
    ],
  },
];
