import type { RouteObject } from "react-router";
import { PublicLayout } from "./layout.tsx";
import { LoginPage } from "./pages/account/login.tsx";
import { ForgotPasswordPage, ResetPasswordPage } from "./pages/account/password.tsx";
import { ProfilePage } from "./pages/account/profile.tsx";
import { RegisterPage } from "./pages/account/register.tsx";
import { CoursePage } from "./pages/catalog/detail.tsx";
import { CatalogPage } from "./pages/catalog/index.tsx";
import { DesignPage } from "./pages/design.tsx";
import { HomePage } from "./pages/home/index.tsx";
import { DashboardPage } from "./pages/learn/dashboard.tsx";
import { LearnPage } from "./pages/learn/lesson.tsx";
import { NotFoundPage } from "./pages/not-found.tsx";
import { PracticePage } from "./pages/practice/index.tsx";
import { ProblemPage } from "./pages/practice/problem.tsx";
import { SubmissionsPage } from "./pages/submissions/index.tsx";
import { SubmissionPage } from "./pages/submissions/submission.tsx";
import { MyProjectsPage } from "./pages/scratch/history.tsx";
import { ScratchActivityPage } from "./pages/scratch/activity.tsx";
import { ScratchPage } from "./pages/scratch/index.tsx";
import { AdminShell, JudgeRoomPage } from "./pages/admin/judge.tsx";
import { GradePage } from "./pages/teach/grade.tsx";
import { GradingListPage } from "./pages/teach/grading.tsx";
import { TeachScratchListPage, TeachScratchPage } from "./pages/teach/scratch.tsx";
import { TeachCoursePage } from "./pages/teach/course.tsx";
import { TeachCoursesPage } from "./pages/teach/courses.tsx";
import { TeachLessonPage } from "./pages/teach/lesson.tsx";
import { TeachProblemPage } from "./pages/teach/problem.tsx";
import { TeachProblemsPage } from "./pages/teach/problems.tsx";
import { TeachShell } from "./pages/teach/shell.tsx";
import { RequireUser } from "./require-user.tsx";

export const routes: RouteObject[] = [
  {
    element: <PublicLayout />,
    children: [
      { index: true, element: <HomePage /> },
      { path: "khoa-hoc", element: <CatalogPage /> },
      { path: "khoa-hoc/:slug", element: <CoursePage /> },
      { path: "luyen-tap", element: <PracticePage /> },
      { path: "luyen-tap/:slug", element: <ProblemPage /> },
      { path: "scratch", element: <ScratchPage /> },
      { path: "scratch/:slug", element: <ScratchActivityPage /> },
      { path: "dang-ky", element: <RegisterPage /> },
      { path: "dang-nhap", element: <LoginPage /> },
      { path: "quen-mat-khau", element: <ForgotPasswordPage /> },
      { path: "dat-lai-mat-khau", element: <ResetPasswordPage /> },
      {
        element: <RequireUser />,
        children: [
          { path: "bai-nop", element: <SubmissionsPage /> },
          { path: "bai-nop/:id", element: <SubmissionPage /> },
          { path: "du-an", element: <MyProjectsPage /> },
          { path: "ho-so", element: <ProfilePage /> },
          { path: "hoc", element: <DashboardPage /> },
          { path: "hoc/:courseId/:lessonId", element: <LearnPage /> },
          {
            path: "soan",
            element: <TeachShell />,
            children: [
              { index: true, element: <TeachCoursesPage /> },
              { path: "khoa/:id", element: <TeachCoursePage /> },
              { path: "bai-tap", element: <TeachProblemsPage /> },
              { path: "bai-tap/:id", element: <TeachProblemPage /> },
              { path: "bai/:id", element: <TeachLessonPage /> },
              { path: "scratch", element: <TeachScratchListPage /> },
              { path: "scratch/:id", element: <TeachScratchPage /> },
              { path: "cham", element: <GradingListPage /> },
              { path: "cham/:id", element: <GradePage /> },
            ],
          },
          {
            path: "quan-tri",
            element: <AdminShell />,
            children: [{ path: "may-cham", element: <JudgeRoomPage /> }],
          },
        ],
      },
      ...(import.meta.env.DEV ? [{ path: "giao-dien", element: <DesignPage /> }] : []),
      { path: "*", element: <NotFoundPage /> },
    ],
  },
];
