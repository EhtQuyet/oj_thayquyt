import { useState } from "react";
import { Link, Outlet, ScrollRestoration, useNavigate } from "react-router";
import { canSupport } from "./lib/admin.ts";
import { logout, useSession } from "./lib/session.ts";
import { isTeacher } from "./lib/classes.ts";
import { isAuthor } from "./lib/teaching.ts";
import { useUnread } from "./lib/unread.ts";

export function PublicLayout() {
  return (
    <div className="flex min-h-dvh flex-col">
      <a
        href="#noi-dung"
        className="sr-only focus:not-sr-only focus:absolute focus:bg-giay focus:p-3"
      >
        Tới nội dung chính
      </a>
      <header className="border-b border-ke bg-giay px-4 sm:px-8">
        <nav
          aria-label="Chính"
          className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-2 sm:gap-x-6"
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
      <main id="noi-dung" className="flex-1 px-4 pb-16 sm:px-8">
        <div className="mx-auto max-w-6xl">
          <Outlet />
        </div>
      </main>
      <footer className="border-t border-ke bg-giay px-4 py-8 text-sm sm:px-8">
        <div className="mx-auto max-w-6xl">
          <p className="font-tieu text-base font-semibold">ThayQuyt</p>
          <p className="mt-1 text-muc-nhat">
            Học lập trình miễn phí cho học sinh Việt Nam. Trang đang được xây dựng.
          </p>
        </div>
      </footer>
    </div>
  );
}

const LINK = "inline-flex min-h-11 items-center whitespace-nowrap no-underline hover:underline";

/** Ở màn hẹp nằm thành hàng thứ hai để không ép tên trang và nút tài khoản. */
function MainLinks() {
  const session = useSession();
  return (
    <div className="order-last flex w-full flex-wrap gap-x-2.5 max-sm:text-sm sm:order-none sm:w-auto sm:gap-x-5">
      <Link to="/khoa-hoc" className={LINK}>
        Khoá học
      </Link>
      <Link to="/luyen-tap" className={LINK}>
        Luyện tập
      </Link>
      <Link to="/scratch" className={LINK}>
        Scratch
      </Link>
      {session.status === "user" && (
        <Link to="/hoc" className={LINK}>
          Đang học
        </Link>
      )}
      {session.status === "user" && (
        <Link to={isTeacher(session.user.roles) ? "/soan/lop" : "/lop"} className={LINK}>
          Lớp
        </Link>
      )}
      {/* Màn hẹp hết chỗ trên một hàng: lối vào nằm ở trang Đang học. */}
      {session.status === "user" && (
        <Link to="/thanh-tich/bang-xep-hang" className={`${LINK} max-sm:hidden`}>
          Xếp hạng
        </Link>
      )}
      {session.status === "user" && isAuthor(session.user.roles) && (
        <Link to="/soan" className={LINK}>
          Soạn bài
        </Link>
      )}
      {/* Người soạn bài đã có lối này trong thanh của xưởng. */}
      {session.status === "user" &&
        canSupport(session.user.roles) &&
        !isAuthor(session.user.roles) && (
          <Link to="/quan-tri/nguoi-dung" className={LINK}>
            Tài khoản
          </Link>
        )}
    </div>
  );
}

function AccountLinks() {
  const session = useSession();
  const navigate = useNavigate();
  const [failed, setFailed] = useState(false);
  const unread = useUnread(session.status === "user" ? session.user.id : null);

  async function leave() {
    setFailed(false);
    try {
      await logout();
      await navigate("/");
    } catch {
      setFailed(true);
    }
  }

  if (session.status === "loading") return null;
  return (
    <div className="ml-auto flex min-w-0 flex-wrap items-center justify-end gap-x-3 sm:gap-x-5">
      {session.status === "user" ? (
        <>
          <Link to="/thong-bao" className={LINK}>
            Thông báo{unread > 0 && ` (${unread})`}
          </Link>
          <Link
            to="/ho-so"
            aria-label={session.user.displayName}
            className={`${LINK} max-w-20 min-w-0 sm:max-w-40`}
          >
            {/* Màn hẹp chỉ đủ chỗ cho tên gọi. */}
            <span className="truncate sm:hidden">
              {session.user.displayName.trim().split(/\s+/).at(-1)}
            </span>
            <span className="truncate max-sm:hidden">{session.user.displayName}</span>
          </Link>
          <button
            type="button"
            className={`${LINK} cursor-pointer underline-offset-[0.2em]`}
            onClick={() => void leave()}
          >
            Đăng xuất
          </button>
          {failed && (
            <p role="alert" className="w-full text-right text-sm text-but-do">
              Chưa đăng xuất được, máy này vẫn đang đăng nhập. Kiểm tra mạng rồi thử lại.
            </p>
          )}
        </>
      ) : (
        <>
          <Link to="/dang-nhap" className={LINK}>
            Đăng nhập
          </Link>
          <Link to="/dang-ky" className="tq-nut px-3 sm:px-5">
            Đăng ký
          </Link>
        </>
      )}
    </div>
  );
}
