import { CODING_SUBJECT } from "@thayquyt/contracts";
import { Navigate, type RouteObject } from "react-router";
import { type PageWidth, PublicLayout } from "./layout.tsx";
import { GoogleReturnPage } from "./pages/account/google.tsx";
import { LoginPage } from "./pages/account/login.tsx";
import { ForgotPasswordPage, ResetPasswordPage } from "./pages/account/password.tsx";
import { ProfilePage } from "./pages/account/profile.tsx";
import { RegisterPage } from "./pages/account/register.tsx";
import { VerifyEmailPage } from "./pages/account/verify-email.tsx";
import { CrashPage } from "./pages/crash.tsx";
import { CppPathPage } from "./pages/catalog/cpp-path.tsx";
import { CoursePage } from "./pages/catalog/detail.tsx";
import { CatalogPage } from "./pages/catalog/index.tsx";
import { DesignPage } from "./pages/design.tsx";
import { HomePage } from "./pages/home/index.tsx";
import { AchievementsPage } from "./pages/achievements/index.tsx";
import { LeaderboardPage } from "./pages/achievements/leaderboard.tsx";
import { DocumentPage, TeachDocumentPage } from "./pages/subjects/document.tsx";
import { DocumentsPage } from "./pages/subjects/documents.tsx";
import { SubjectHomePage } from "./pages/subjects/home.tsx";
import { SubjectsPage } from "./pages/subjects/index.tsx";
import { QuizzesPage } from "./pages/subjects/quizzes.tsx";
import { MasteryPage } from "./pages/subjects/mastery.tsx";
import { GamesPage } from "./pages/subjects/games/index.tsx";
import { PlayPage } from "./pages/subjects/games/play.tsx";
import { TeachJourneyPage } from "./pages/teach/journey/chapter.tsx";
import { TeachJourneysPage } from "./pages/teach/journey/index.tsx";
import { PetPage } from "./pages/game/pet.tsx";
import { JourneyPlayPage } from "./pages/game/play.tsx";
import { JourneyPage } from "./pages/game/region.tsx";
import { GameWorld, InSubject } from "./pages/game/screen.tsx";
import { WorldPage } from "./pages/game/world.tsx";
import { ReviewPage } from "./pages/subjects/review.tsx";
import { TeachDocumentsPage } from "./pages/teach/documents.tsx";
import { MovedToCoding, SubjectArea } from "./pages/subjects/area.tsx";
import { LearnPage } from "./pages/learn/lesson.tsx";
import { AttemptPage } from "./pages/attempt/index.tsx";
import { ExamLobbyPage } from "./pages/attempt/lobby.tsx";
import { AssignmentPage } from "./pages/classes/assignment.tsx";
import { ClassroomPage } from "./pages/classes/classroom.tsx";
import { ClassesPage } from "./pages/classes/index.tsx";
import { ContestPage } from "./pages/contests/contest.tsx";
import { ContestsPage } from "./pages/contests/index.tsx";
import { NotFoundPage } from "./pages/not-found.tsx";
import { PostPage } from "./pages/posts/post.tsx";
import { PostsPage } from "./pages/posts/index.tsx";
import { PapersPage } from "./pages/papers/index.tsx";
import { PaperPage } from "./pages/papers/paper.tsx";
import { TrialPage } from "./pages/papers/trial.tsx";
import { PracticePage } from "./pages/practice/index.tsx";
import { ProblemPage } from "./pages/practice/problem.tsx";
import { SubmissionsPage } from "./pages/submissions/index.tsx";
import { ErrorNotebookPage } from "./pages/submissions/error-notebook.tsx";
import { SubmissionPage } from "./pages/submissions/submission.tsx";
import { MyProjectsPage } from "./pages/scratch/history.tsx";
import { ScratchActivityPage } from "./pages/scratch/activity.tsx";
import { ScratchPage } from "./pages/scratch/index.tsx";
import { AssistantPage } from "./pages/admin/assistant.tsx";
import { SubjectDeskPage } from "./pages/admin/subjects.tsx";
import { AuditPage } from "./pages/admin/audit.tsx";
import { JudgeRoomPage } from "./pages/admin/judge.tsx";
import { FiguresPage } from "./pages/admin/figures.tsx";
import { OverviewPage } from "./pages/admin/overview.tsx";
import { AdminShell } from "./pages/admin/shell.tsx";
import { AccountPage } from "./pages/admin/user.tsx";
import { AccountsPage } from "./pages/admin/users.tsx";
import { GradePage } from "./pages/teach/grade.tsx";
import { GradingListPage } from "./pages/teach/grading.tsx";
import { TeachScratchListPage, TeachScratchPage } from "./pages/teach/scratch.tsx";
import { BankPage } from "./pages/teach/bank/index.tsx";
import { TeachCoursePage } from "./pages/teach/course.tsx";
import { TeachCoursesPage } from "./pages/teach/courses.tsx";
import { TeachLessonPage } from "./pages/teach/lesson.tsx";
import { TeachPostPage, TeachPostsPage } from "./pages/teach/posts.tsx";
import { TeachProblemPage } from "./pages/teach/problem.tsx";
import { TeachProblemsPage } from "./pages/teach/problems.tsx";
import { TeachAssignmentPage } from "./pages/teach/classes/assignment.tsx";
import { TeachAttemptPage } from "./pages/teach/classes/attempt.tsx";
import { TeachClassroomPage } from "./pages/teach/classes/classroom.tsx";
import { TeachExamPage } from "./pages/teach/classes/exam.tsx";
import { TeachClassesPage } from "./pages/teach/classes/index.tsx";
import { MonthlySlipsPage } from "./pages/teach/classes/monthly.tsx";
import { TeachQuizPage } from "./pages/teach/classes/quiz.tsx";
import { TeachQuizzesPage } from "./pages/teach/classes/quizzes.tsx";
import { TeachContestPage } from "./pages/teach/contests/contest.tsx";
import { TeachContestsPage } from "./pages/teach/contests/index.tsx";
import { TeachPapersPage } from "./pages/teach/papers/index.tsx";
import { TeachPaperPage } from "./pages/teach/papers/paper.tsx";
import { TeachShell } from "./pages/teach/shell.tsx";
import { canModerate, canPost } from "./lib/community.ts";
import { CheckPage } from "./pages/teach/check.tsx";
import { ReportsPage } from "./pages/teach/reports.tsx";
import { canHost } from "./lib/contests.ts";
import { canCompile } from "./lib/papers.ts";
import { NewPasswordPage } from "./pages/account/new-password.tsx";
import { NewAccountsPage } from "./pages/teach/classes/accounts.tsx";
import { RequireUser } from "./require-user.tsx";

const GON: PageWidth = "gon";
const RONG: PageWidth = "rong";

/** Tin học là khu duy nhất có chấm code, Scratch, đề thi và contest nên có bảng đường dẫn riêng. */
const coding: RouteObject = {
  path: "tin-hoc",
  children: [
    { index: true, element: <HomePage /> },
    { path: "lo-trinh-cpp", element: <CppPathPage /> },
    { path: "khoa-hoc", element: <CatalogPage subject={CODING_SUBJECT} /> },
    { path: "tai-lieu", element: <DocumentsPage subject={CODING_SUBJECT} /> },
    { path: "tai-lieu/:id", element: <DocumentPage subject={CODING_SUBJECT} /> },
    { path: "trac-nghiem", element: <QuizzesPage subject={CODING_SUBJECT} /> },
    { path: "luyen-tap", element: <PracticePage /> },
    { path: "luyen-tap/:slug", handle: RONG, element: <ProblemPage /> },
    { path: "de-thi", element: <PapersPage /> },
    { path: "de-thi/:id", element: <PaperPage /> },
    { path: "scratch", element: <ScratchPage /> },
    { path: "scratch/:slug", element: <ScratchActivityPage /> },
    { path: "bang-tin", element: <PostsPage /> },
    { path: "bang-tin/:id", element: <PostPage /> },
    {
      element: <RequireUser />,
      children: [
        { path: "bai-nop", element: <SubmissionsPage /> },
        { path: "bai-nop/:id", element: <SubmissionPage /> },
        { path: "so-tay-loi-sai", element: <ErrorNotebookPage /> },
        { path: "on-cau-sai", element: <ReviewPage subject={CODING_SUBJECT} /> },
        { path: "ban-do", element: <MasteryPage subject={CODING_SUBJECT} /> },
        { path: "du-an", handle: GON, element: <MyProjectsPage /> },
        { path: "contest", element: <ContestsPage /> },
        { path: "contest/:id", element: <ContestPage /> },
        { path: "thi-thu/:id", element: <TrialPage /> },
        { path: "thanh-tich", element: <AchievementsPage /> },
        { path: "thanh-tich/bang-xep-hang", element: <LeaderboardPage /> },
      ],
    },
  ],
};

/** Các môn còn lại: đường dẫn đầu là chữ quản trị đặt cho môn, thêm môn là có khu mới ngay. */
const others: RouteObject = {
  path: ":mon",
  children: [
    { index: true, element: <SubjectArea page={SubjectHomePage} /> },
    { path: "khoa-hoc", element: <SubjectArea page={CatalogPage} /> },
    { path: "luyen-tap", element: <SubjectArea page={QuizzesPage} /> },
    {
      element: <RequireUser />,
      children: [
        { path: "on-cau-sai", element: <SubjectArea page={ReviewPage} /> },
        { path: "ban-do", element: <SubjectArea page={MasteryPage} /> },
        { path: "tro-choi", element: <SubjectArea page={GamesPage} /> },
        { path: "tro-choi/:tro", element: <SubjectArea page={PlayPage} /> },
      ],
    },
    { path: "tai-lieu", element: <SubjectArea page={DocumentsPage} /> },
    { path: "tai-lieu/:id", element: <SubjectArea page={DocumentPage} /> },
  ],
};

/** Trước đây các khu của Tin học đứng ngay ở gốc. Thông báo, thư và dấu trang cũ còn trỏ vào đó. */
const moved: RouteObject[] = [
  "luyen-tap",
  "scratch",
  "du-an",
  "de-thi",
  "thi-thu",
  "contest",
  "bai-nop",
  "bang-tin",
  "thanh-tich",
].map((path) => ({ path: `${path}/*`, element: <MovedToCoding /> }));

/** Game chiếm cả màn hình nên đứng ngoài khung của trang học. */
const game: RouteObject = {
  path: "hanh-trinh",
  element: <GameWorld />,
  errorElement: <CrashPage />,
  children: [
    {
      element: <RequireUser />,
      children: [
        { index: true, element: <WorldPage /> },
        { path: "thu-cung", element: <PetPage /> },
        { path: ":mon", element: <InSubject page={JourneyPage} /> },
        { path: ":mon/:ai", element: <InSubject page={JourneyPlayPage} /> },
      ],
    },
  ],
};

export const routes: RouteObject[] = [
  game,
  {
    element: <PublicLayout />,
    errorElement: <CrashPage />,
    children: [
      {
        // Trang hỏng thì menu vẫn còn; chỉ khi chính khung ngoài hỏng mới thay cả màn.
        errorElement: <CrashPage />,
        children: [
          { index: true, element: <SubjectsPage /> },
          { path: "mon", element: <Navigate to="/" replace /> },
          coding,
          others,
          ...moved,
          { path: "khoa-hoc", element: <CatalogPage /> },
          { path: "khoa-hoc/:slug", element: <CoursePage /> },
          { path: "dang-ky", element: <RegisterPage /> },
          { path: "dang-nhap", element: <LoginPage /> },
          { path: "dang-nhap/google", element: <GoogleReturnPage /> },
          { path: "xac-nhan-email", element: <VerifyEmailPage /> },
          { path: "quen-mat-khau", element: <ForgotPasswordPage /> },
          { path: "dat-lai-mat-khau", element: <ResetPasswordPage /> },
          {
            element: <RequireUser />,
            children: [
              { path: "ho-so", element: <ProfilePage /> },
              { path: "doi-mat-khau", element: <NewPasswordPage /> },
              { path: "lop", element: <ClassesPage /> },
              { path: "lop/:id", element: <ClassroomPage /> },
              { path: "bai-giao/:id", handle: GON, element: <AssignmentPage /> },
              { path: "thi/:id", handle: GON, element: <ExamLobbyPage /> },
              { path: "lam-bai/:attemptId", element: <AttemptPage /> },
              { path: "thong-bao", element: <Navigate to="/" replace /> },
              { path: "hoc", element: <Navigate to="/" replace /> },
              { path: "hoc/:courseId/:lessonId", element: <LearnPage /> },
              {
                path: "soan/contest",
                handle: RONG,
                element: <TeachShell allow={canHost} />,
                children: [
                  { index: true, element: <TeachContestsPage /> },
                  { path: ":id", element: <TeachContestPage /> },
                ],
              },
              {
                path: "soan/de-thi",
                handle: RONG,
                element: <TeachShell allow={canCompile} />,
                children: [
                  { index: true, element: <TeachPapersPage /> },
                  { path: ":id", element: <TeachPaperPage /> },
                ],
              },
              {
                path: "soan/bang-tin",
                handle: RONG,
                element: <TeachShell allow={canPost} />,
                children: [
                  { index: true, element: <TeachPostsPage /> },
                  { path: ":id", element: <TeachPostPage /> },
                ],
              },
              {
                path: "soan/bao-cao",
                handle: RONG,
                element: <TeachShell allow={canModerate} />,
                children: [{ index: true, element: <ReportsPage /> }],
              },
              {
                path: "soan",
                handle: RONG,
                element: <TeachShell />,
                children: [
                  { index: true, element: <TeachCoursesPage /> },
                  { path: "khoa/:id", element: <TeachCoursePage /> },
                  { path: "bai-tap", element: <TeachProblemsPage /> },
                  { path: "bai-tap/:id", element: <TeachProblemPage /> },
                  { path: "bai/:id", element: <TeachLessonPage /> },
                  { path: "scratch", element: <TeachScratchListPage /> },
                  { path: "scratch/:id", element: <TeachScratchPage /> },
                  { path: "lop", element: <TeachClassesPage /> },
                  { path: "lop/:id", element: <TeachClassroomPage /> },
                  { path: "lop/:id/phieu-thang", element: <MonthlySlipsPage /> },
                  { path: "lop/:id/tai-khoan", element: <NewAccountsPage /> },
                  { path: "bai-giao/:id", element: <TeachAssignmentPage /> },
                  { path: "tai-lieu", element: <TeachDocumentsPage /> },
                  { path: "tai-lieu/:id", element: <TeachDocumentPage /> },
                  { path: "ngan-hang", element: <BankPage /> },
                  { path: "trac-nghiem", element: <TeachQuizzesPage /> },
                  { path: "trac-nghiem/:id", element: <TeachQuizPage /> },
                  { path: "hanh-trinh", element: <TeachJourneysPage /> },
                  { path: "hanh-trinh/:id", element: <TeachJourneyPage /> },
                  { path: "duyet/:loai/:id", element: <CheckPage /> },
                  { path: "ky-thi/:id", element: <TeachExamPage /> },
                  { path: "luot/:id", element: <TeachAttemptPage /> },
                  { path: "cham", element: <GradingListPage /> },
                  { path: "cham/:id", element: <GradePage /> },
                ],
              },
              {
                path: "quan-tri",
                handle: RONG,
                children: [
                  {
                    element: <AdminShell roles={["admin", "support"]} />,
                    children: [
                      { index: true, element: <OverviewPage /> },
                      { path: "nguoi-dung", element: <AccountsPage /> },
                      { path: "nguoi-dung/:id", element: <AccountPage /> },
                    ],
                  },
                  {
                    element: <AdminShell roles={["admin"]} />,
                    children: [
                      { path: "mon-hoc", element: <SubjectDeskPage /> },
                      { path: "so-lieu", element: <FiguresPage /> },
                      { path: "nhat-ky", element: <AuditPage /> },
                      { path: "may-cham", element: <JudgeRoomPage /> },
                      { path: "bot", element: <AssistantPage /> },
                    ],
                  },
                ],
              },
            ],
          },
          ...(import.meta.env.DEV ? [{ path: "giao-dien", element: <DesignPage /> }] : []),
          { path: "*", element: <NotFoundPage /> },
        ],
      },
    ],
  },
];
