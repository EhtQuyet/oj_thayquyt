import { Icon } from "@thayquyt/ui";
import { Link, NavLink, Outlet, ScrollRestoration, useLocation } from "react-router";
import { AccountMenu } from "./account-menu.tsx";
import { DeskNav, deskHome, inDesk } from "./desk-nav.tsx";
import { useSession } from "./lib/session.ts";
import { useUnread } from "./lib/unread.ts";

export function PublicLayout() {
  const desk = inDesk(useLocation().pathname);
  return (
    <div className="flex min-h-dvh flex-col">
      <a
        href="#noi-dung"
        className="sr-only focus:not-sr-only focus:absolute focus:z-40 focus:bg-giay focus:p-3"
      >
        Tới nội dung chính
      </a>
      <header className="border-b border-ke bg-giay px-4 sm:px-8">
        <nav
          aria-label="Chính"
          className="flex flex-wrap items-center gap-x-2 sm:gap-x-3 lg:gap-x-6 2xl:gap-x-10"
        >
          <Link
            to="/"
            className="inline-flex min-h-14 items-center gap-2.5 font-tieu text-xl font-semibold text-muc no-underline sm:min-h-16"
          >
            <img src="/favicon.svg" alt="" width="32" height="32" />
            <span className="sr-only sm:not-sr-only">ThayQuyt</span>
          </Link>
          <MainLinks />
          <AccountLinks />
        </nav>
      </header>
      <ScrollRestoration />
      <div className={desk ? "tq-ban" : "flex flex-1 flex-col"}>
        {desk && <DeskNav />}
        <main id="noi-dung" className="min-w-0 flex-1 px-4 pb-16 sm:px-8">
          <div className="mx-auto max-w-480">
            <Outlet />
          </div>
        </main>
      </div>
      {/* Khu quản lý là chỗ làm việc, không cần chân trang giới thiệu. */}
      {!desk && (
        <footer className="border-t border-ke bg-giay px-4 py-8 text-sm sm:px-8">
          <div className="mx-auto max-w-480">
            <p className="font-tieu text-base font-semibold">ThayQuyt</p>
            <p className="mt-1 text-muc-nhat">
              Học lập trình miễn phí cho học sinh Việt Nam. Trang đang được xây dựng.
            </p>
          </div>
        </footer>
      )}
    </div>
  );
}

const LINK = "inline-flex min-h-11 items-center whitespace-nowrap no-underline hover:underline";

/** Ở màn hẹp nằm thành hàng thứ hai để không ép tên trang và nút tài khoản. */
function MainLinks() {
  const session = useSession();
  const { pathname } = useLocation();
  const desk = session.status === "user" ? deskHome(session.user.roles) : null;
  const item = (to: string, label: string, className = "") => (
    <NavLink to={to} className={`tq-muc-chinh ${className}`}>
      {label}
    </NavLink>
  );
  return (
    <div className="order-last flex w-full flex-wrap gap-x-1.75 max-sm:text-sm sm:order-none sm:w-auto sm:gap-x-3 sm:max-lg:text-[0.9375rem] lg:gap-x-5 2xl:gap-x-8">
      {item("/khoa-hoc", "Khoá học")}
      {item("/luyen-tap", "Luyện tập")}
      {item("/scratch", "Scratch")}
      {/* Người dạy và quản trị không học ở đây: chỗ này nhường cho khu quản lý. */}
      {session.status === "user" && !desk && (
        <>
          {item("/hoc", "Đang học")}
          {item("/lop", "Lớp")}
        </>
      )}
      {/* Học sinh dùng màn hẹp hết chỗ trên một hàng: lối vào nằm trong nút tên tài khoản. */}
      {session.status === "user" &&
        item("/thanh-tich/bang-xep-hang", "Xếp hạng", desk ? "" : "max-sm:hidden")}
      {desk && (
        <Link
          to={desk}
          className="tq-muc-chinh"
          aria-current={inDesk(pathname) ? "true" : undefined}
        >
          Quản lý
        </Link>
      )}
    </div>
  );
}

function AccountLinks() {
  const session = useSession();
  const unread = useUnread(session.status === "user" ? session.user.id : null);

  if (session.status === "loading") return null;
  if (session.status !== "user") {
    return (
      <div className="ml-auto flex items-center gap-x-3 sm:gap-x-5">
        <Link to="/dang-nhap" className={LINK}>
          Đăng nhập
        </Link>
        <Link to="/dang-ky" className="tq-nut px-3 sm:px-5">
          Đăng ký
        </Link>
      </div>
    );
  }
  const { displayName, roles } = session.user;
  return (
    <div className="ml-auto flex min-w-0 items-center justify-end gap-x-3 sm:gap-x-5">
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
        links={[
          ["/ho-so", "Hồ sơ"],
          ["/thanh-tich", "Thành tích"],
          ["/thanh-tich/bang-xep-hang", "Bảng xếp hạng"],
          ["/bai-nop", "Bài đã nộp"],
          ...(deskHome(roles)
            ? ([
                ["/hoc", "Khoá đang học"],
                ["/lop", "Lớp đang tham gia"],
              ] as [string, string][])
            : []),
        ]}
      />
    </div>
  );
}
