import { Button, MenuIcon } from "@thayquyt/ui";
import { useEffect } from "react";
import { Link, Navigate, Outlet, ScrollRestoration, useLocation, useMatches } from "react-router";
import { type AccountLink, AccountMenu } from "./account-menu.tsx";
import { Assistant } from "./assistant.tsx";
import { Backdrop } from "./backdrop.tsx";
import { DeskNav, deskHome, inDesk } from "./desk-nav.tsx";
import { IntroTicker } from "./intro-ticker.tsx";
import { leaveFullScreen } from "./lib/full-screen.ts";
import { useCurrentSubject } from "./lib/here.ts";
import { useSession } from "./lib/session.ts";
import { isAuthor } from "./lib/teaching.ts";
import { loadSubjects, useSubjects } from "./lib/subjects.ts";
import { Loading } from "./loading.tsx";
import { Logo } from "./logo.tsx";
import { MainMenu } from "./main-menu.tsx";
import { NoticeBell } from "./notice-bell.tsx";
import { SiteFooter } from "./site-footer.tsx";
import { SubjectSwitch } from "./subject-switch.tsx";

/** Bề rộng nội dung, khai trong `handle` của route. Trang ít cột thì co, bảng và khu làm việc thì giãn. */
const WIDTHS = { gon: "max-w-248", vua: "max-w-352", rong: "max-w-480" };
export type PageWidth = keyof typeof WIDTHS;

function usePageWidth() {
  const asked = useMatches().findLast((m) => m.handle !== undefined)?.handle;
  return WIDTHS[(asked as PageWidth | undefined) ?? "vua"];
}

export function PublicLayout() {
  const { pathname } = useLocation();
  const desk = inDesk(pathname);
  const width = usePageWidth();
  const session = useSession();
  // Trang nào cũng cần tên và đường dẫn của môn nên đợi có danh sách mới dựng nội dung.
  const subjects = useSubjects();
  const subject = useCurrentSubject(pathname);
  /** Trang quản lý của người dạy và quản trị; null với học sinh và khách. */
  const deskAt = session.status === "user" ? deskHome(session.user.roles) : null;
  /** Thầy cô vừa cấp mật khẩu: đặt mật khẩu riêng xong mới đi tiếp. API cũng chặn như vậy. */
  const locked = session.status === "user" && session.user.mustChangePassword;
  // Từ game ra, bằng nút thoát hay nút quay lại của trình duyệt, thì trở về cửa sổ thường.
  useEffect(leaveFullScreen, []);
  return (
    <div
      className="tq-trang flex min-h-dvh flex-col"
      data-thi={pathname.startsWith("/lam-bai/") || undefined}
      data-quan-ly={desk || undefined}
      data-khong-menu={(!desk && !subject) || undefined}
    >
      <a
        href="#noi-dung"
        className="sr-only focus:not-sr-only focus:absolute focus:z-40 focus:bg-giay focus:p-3"
      >
        Tới nội dung chính
      </a>
      {!desk && !pathname.startsWith("/lam-bai/") && <Backdrop />}
      <header className="tq-dau-trang">
        <nav aria-label="Chính" className="mx-auto w-full max-w-480">
          <Link
            to={desk ? (deskAt ?? "/") : "/"}
            aria-label={desk ? "ThayQuyt, trang quản lý" : "ThayQuyt, trang chủ"}
            className={`inline-flex min-h-11 shrink-0 items-center gap-1.5 ${desk ? "xl:w-[16.5rem]" : ""}`}
          >
            {/* Vừa đủ chỗ cho menu trên máy tính nhỏ thì chỉ còn biểu tượng. */}
            <Logo name={desk ? "max-sm:hidden" : subject ? "lg:max-[70rem]:hidden" : ""} />
          </Link>
          {desk
            ? session.status === "user" &&
              isAuthor(session.user.roles) &&
              subjects.status === "ready" && <SubjectSwitch />
            : subject && (
                <MainMenu
                  subject={subject}
                  signedIn={session.status === "user"}
                  inClass={session.status === "user" && deskAt === null}
                />
              )}
          {pathname === "/" && subjects.status === "ready" && <IntroTicker />}
          <AccountLinks
            desk={desk}
            other={!desk && deskAt ? [deskAt, "Trang quản trị", "tools"] : null}
          />
        </nav>
      </header>
      <ScrollRestoration />
      <div className={desk ? "tq-ban" : "flex flex-1 flex-col"}>
        {desk && <DeskNav />}
        <main id="noi-dung" className="min-w-0 flex-1 px-4 pb-16 sm:px-8">
          <div className={`mx-auto ${width}`}>
            {locked && pathname !== "/doi-mat-khau" ? (
              <Navigate to="/doi-mat-khau" replace />
            ) : subjects.status === "ready" ? (
              <Outlet />
            ) : subjects.status === "loading" ? (
              <Loading page>Đang tải</Loading>
            ) : (
              <div role="alert" className="tq-khung mt-8 p-6">
                <p className="mb-4">Chưa mở được trang. Kiểm tra mạng rồi thử lại.</p>
                <Button variant="secondary" onClick={() => void loadSubjects()}>
                  Tải lại
                </Button>
              </div>
            )}
          </div>
        </main>
      </div>
      {/* Khu quản lý là chỗ làm việc, không cần chân trang giới thiệu. */}
      {!desk && <SiteFooter width={width === WIDTHS.gon ? WIDTHS.vua : width} />}
    </div>
  );
}

const LINK =
  "inline-flex min-h-11 items-center whitespace-nowrap font-semibold no-underline hover:underline";

/** `other`: lối sang trang quản trị, chỉ người dạy và quản trị có. */
function AccountLinks({ desk, other }: { desk: boolean; other: AccountLink | null }) {
  const session = useSession();

  if (session.status === "loading") return null;
  if (session.status !== "user") {
    return (
      <div className="ml-auto flex items-center gap-x-2 sm:gap-x-5">
        <Link to="/dang-nhap" className={`${LINK} max-sm:text-sm`}>
          Đăng nhập
        </Link>
        <Link to="/dang-ky" className="tq-nut whitespace-nowrap px-2.5 max-sm:text-sm sm:px-5">
          Đăng ký
        </Link>
      </div>
    );
  }
  const { displayName } = session.user;
  return (
    <div className="ml-auto flex min-w-0 items-center justify-end gap-x-1 sm:gap-x-2">
      {desk && (
        <Link
          to="/"
          aria-label="Trang học tập"
          className="tq-nut gap-2 max-md:border-transparent max-md:px-2 sm:mr-1"
          data-kieu="secondary"
        >
          <MenuIcon name="cap" />
          <span className="max-md:hidden">Trang học tập</span>
        </Link>
      )}
      {!session.user.mustChangePassword && (
        <>
          <Assistant key={session.user.id} userId={session.user.id} />
          <NoticeBell userId={session.user.id} />
        </>
      )}
      <AccountMenu
        name={displayName}
        quyt={session.user.student?.bugColor}
        photo={session.user.avatar}
        links={[
          ["/ho-so", "Hồ sơ", "person"],
          ["/", "Chọn môn học", "cards"],
          ...(other ? [other] : []),
        ]}
      />
    </div>
  );
}
