import { Icon, type IconName } from "@thayquyt/ui";
import { Link, Navigate, Outlet, ScrollRestoration, useLocation, useMatches } from "react-router";
import { AccountMenu, type AccountLink } from "./account-menu.tsx";
import { Assistant } from "./assistant.tsx";
import { DeskNav, deskHome, inDesk } from "./desk-nav.tsx";
import { type Section, SECTIONS, sectionOf } from "./lib/khu.ts";
import { useSession } from "./lib/session.ts";
import { useUnread } from "./lib/unread.ts";
import { SiteFooter } from "./site-footer.tsx";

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
  /** Thầy cô vừa cấp mật khẩu: đặt mật khẩu riêng xong mới đi tiếp. API cũng chặn như vậy. */
  const locked = session.status === "user" && session.user.mustChangePassword;
  return (
    <div
      className="tq-trang flex min-h-dvh flex-col"
      data-thi={pathname.startsWith("/lam-bai/") || undefined}
    >
      <a
        href="#noi-dung"
        className="sr-only focus:not-sr-only focus:absolute focus:z-40 focus:bg-giay focus:p-3"
      >
        Tới nội dung chính
      </a>
      <header className="tq-dau-trang">
        <nav aria-label="Chính" className="mx-auto w-full max-w-480">
          <Link
            to="/"
            className="inline-flex min-h-11 items-center gap-2 font-tieu text-xl font-bold text-muc no-underline"
          >
            <img src="/favicon.svg" alt="" width="32" height="32" />
            ThayQuyt
          </Link>
          <MainLinks />
          <AccountLinks />
        </nav>
      </header>
      <ScrollRestoration />
      <div className={desk ? "tq-ban" : "flex flex-1 flex-col"}>
        {desk && <DeskNav />}
        <main id="noi-dung" className="min-w-0 flex-1 px-4 pb-16 sm:px-8">
          <div className={`mx-auto ${width}`}>
            {locked && pathname !== "/doi-mat-khau" ? (
              <Navigate to="/doi-mat-khau" replace />
            ) : (
              <Outlet />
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

/** Dưới 1024px nằm ở đáy màn hình. */
function MainLinks() {
  const session = useSession();
  const { pathname } = useLocation();
  const desk = session.status === "user" ? deskHome(session.user.roles) : null;
  const face = (icon: IconName, label: string) => (
    <>
      <span>
        <Icon name={icon} />
      </span>
      {label}
    </>
  );
  const item = (section: Section, to: string, label: string, className = "") => (
    <Link
      to={to}
      className={`tq-muc-chinh ${className}`}
      // Trang con như bài nộp hay kỳ thi cũng làm sáng mục của khu mình.
      aria-current={
        pathname === to
          ? "page"
          : !inDesk(pathname) && sectionOf(pathname) === section
            ? "true"
            : undefined
      }
    >
      {face(SECTIONS[section].icon, label)}
    </Link>
  );
  return (
    <div className="tq-menu">
      {item("khoa-hoc", "/khoa-hoc", "Khoá học")}
      {item("luyen-tap", "/luyen-tap", "Luyện tập")}
      {/* Khách chưa xem được bài nộp. Trên điện thoại học sinh vào từ nút tên tài khoản. */}
      {session.status === "user" &&
        item("bai-nop", "/bai-nop", "Bài nộp", desk ? "" : "max-lg:hidden")}
      {item("scratch", "/scratch", "Scratch")}
      {/* Người dạy và quản trị không học ở đây: chỗ này nhường cho khu quản lý. */}
      {session.status === "user" && !desk && (
        <>
          {item("dang-hoc", "/hoc", "Đang học")}
          {item("lop", "/lop", "Lớp")}
        </>
      )}
      {session.status === "user" && item("contest", "/contest", "Contest", "max-lg:hidden")}
      {/* Thanh đáy trên điện thoại chỉ đủ năm mục: học sinh vào từ nút tên tài khoản. */}
      {session.status === "user" &&
        item("xep-hang", "/thanh-tich/bang-xep-hang", "Xếp hạng", "max-lg:hidden")}
      {desk && (
        <Link
          to={desk}
          className="tq-muc-chinh"
          aria-current={inDesk(pathname) ? "true" : undefined}
        >
          {face("tools", "Quản lý")}
        </Link>
      )}
    </div>
  );
}

function AccountLinks() {
  const session = useSession();
  const unread = useUnread(
    session.status === "user" && !session.user.mustChangePassword ? session.user.id : null,
  );

  if (session.status === "loading") return null;
  if (session.status !== "user") {
    return (
      <div className="ml-auto flex items-center gap-x-2 sm:gap-x-5 lg:ml-0">
        <Link to="/dang-nhap" className={`${LINK} max-sm:text-sm`}>
          Đăng nhập
        </Link>
        <Link to="/dang-ky" className="tq-nut whitespace-nowrap px-2.5 max-sm:text-sm sm:px-5">
          Đăng ký
        </Link>
      </div>
    );
  }
  const { displayName, roles } = session.user;
  return (
    <div className="ml-auto flex min-w-0 items-center justify-end sm:gap-x-2 lg:ml-0">
      {!session.user.mustChangePassword && (
        <Assistant key={session.user.id} userId={session.user.id} />
      )}
      <Link
        to="/thong-bao"
        aria-label={unread > 0 ? `Thông báo, ${unread} chưa đọc` : "Thông báo"}
        className="tq-chuong"
      >
        <Icon name="bell" />
        {unread > 0 && <span aria-hidden="true">{unread > 99 ? "99+" : unread}</span>}
      </Link>
      <AccountMenu
        name={displayName}
        quyt={session.user.student?.bugColor}
        photo={session.user.avatar}
        links={[
          ["/ho-so", "Hồ sơ", "person"],
          ["/contest", "Contest", "target"],
          ["/thanh-tich", "Thành tích", "trophy"],
          ["/thanh-tich/bang-xep-hang", "Bảng xếp hạng", "chart"],
          ["/bai-nop?scope=mine", "Bài đã nộp", "code"],
          ...(deskHome(roles)
            ? ([
                ["/hoc", "Khoá đang học", "flag"],
                ["/lop", "Lớp đang tham gia", "people"],
              ] as AccountLink[])
            : []),
        ]}
      />
    </div>
  );
}
