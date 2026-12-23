import { useState } from "react";
import { Link, Outlet, ScrollRestoration, useNavigate } from "react-router";
import { logout, useSession } from "./lib/session.ts";
import { isAuthor } from "./lib/teaching.ts";

export function PublicLayout() {
  return (
    <div className="flex min-h-dvh flex-col">
      <a
        href="#noi-dung"
        className="sr-only focus:not-sr-only focus:absolute focus:bg-giay focus:p-3"
      >
        Tới nội dung chính
      </a>
      <header className="tq-dem border-b border-ke px-4 sm:px-8">
        <nav
          aria-label="Chính"
          className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-2 sm:gap-x-6"
        >
          <Link
            to="/"
            className="font-tieu inline-flex min-h-16 items-center gap-2 text-xl font-bold text-muc no-underline"
          >
            <span className="rounded bg-nang p-1">
              <img src="/favicon.svg" alt="" width="26" height="26" />
            </span>
            ThayQuyt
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
      <footer className="tq-dem px-4 py-8 text-sm sm:px-8">
        <div className="mx-auto max-w-6xl">
          <p className="font-tieu text-lg font-bold">ThayQuyt</p>
          <p className="mt-1 text-muc-nhat">
            Học lập trình miễn phí cho học sinh Việt Nam. Trang đang được xây dựng.
          </p>
        </div>
      </footer>
    </div>
  );
}

const LINK = "inline-flex min-h-11 items-center";

/** Ở màn hẹp nằm thành hàng thứ hai để không ép tên trang và nút tài khoản. */
function MainLinks() {
  const session = useSession();
  return (
    <div className="order-last flex w-full gap-x-5 sm:order-none sm:w-auto">
      <Link to="/khoa-hoc" className={LINK}>
        Khoá học
      </Link>
      {session.status === "user" && (
        <Link to="/hoc" className={LINK}>
          Đang học
        </Link>
      )}
      {session.status === "user" && isAuthor(session.user.roles) && (
        <Link to="/soan" className={LINK}>
          Soạn bài
        </Link>
      )}
    </div>
  );
}

function AccountLinks() {
  const session = useSession();
  const navigate = useNavigate();
  const [failed, setFailed] = useState(false);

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
          <Link to="/ho-so" className={`${LINK} max-w-24 min-w-0 sm:max-w-40`}>
            <span className="truncate">{session.user.displayName}</span>
          </Link>
          <button
            type="button"
            className={`${LINK} cursor-pointer text-troi underline underline-offset-[0.2em]`}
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
          <Link to="/dang-ky" className="tq-nut border-vien px-2 text-muc no-underline sm:px-5">
            Đăng ký
          </Link>
        </>
      )}
    </div>
  );
}
