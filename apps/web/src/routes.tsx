import type { RouteObject } from "react-router";
import { PublicLayout } from "./layout.tsx";
import { LoginPage } from "./pages/account/login.tsx";
import { ForgotPasswordPage, ResetPasswordPage } from "./pages/account/password.tsx";
import { ProfilePage } from "./pages/account/profile.tsx";
import { RegisterPage } from "./pages/account/register.tsx";
import { VerifyEmailPage } from "./pages/account/verify-email.tsx";
import { DesignPage } from "./pages/design.tsx";
import { HomePage } from "./pages/home.tsx";
import { NotFoundPage } from "./pages/not-found.tsx";
import { RequireUser } from "./require-user.tsx";

export const routes: RouteObject[] = [
  {
    element: <PublicLayout />,
    children: [
      { index: true, element: <HomePage /> },
      { path: "dang-ky", element: <RegisterPage /> },
      { path: "dang-nhap", element: <LoginPage /> },
      { path: "quen-mat-khau", element: <ForgotPasswordPage /> },
      { path: "dat-lai-mat-khau", element: <ResetPasswordPage /> },
      { path: "xac-minh-email", element: <VerifyEmailPage /> },
      { element: <RequireUser />, children: [{ path: "ho-so", element: <ProfilePage /> }] },
      ...(import.meta.env.DEV ? [{ path: "giao-dien", element: <DesignPage /> }] : []),
      { path: "*", element: <NotFoundPage /> },
    ],
  },
];
