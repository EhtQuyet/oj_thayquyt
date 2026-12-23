import { useState } from "react";
import { Link, Outlet, useNavigate } from "react-router";
import { logout, useSession } from "./lib/session.ts";

export function PublicLayout() {
  return (
    <>
      <a
        href="#noi-dung"
        className="sr-only focus:not-sr-only focus:absolute focus:bg-giay focus:p-3"
      >
        Tới nội dung chính
      </a>
      <header className="border-b border-ke px-4 sm:px-8">
        <nav aria-label="Chính" className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6">
          <Link
            to="/"
            className="font-tieu inline-flex min-h-14 items-center text-xl font-bold text-muc no-underline"
          >
            ThayQuyt
          </Link>
          <AccountLinks />
        </nav>
      </header>
      <main id="noi-dung" className="px-4 pb-16 sm:px-8">
        <div className="mx-auto max-w-6xl">
          <Outlet />
        </div>
      </main>
      <footer className="border-t border-ke px-4 py-6 text-sm text-muc-nhat sm:px-8">
        <p className="mx-auto max-w-6xl">ThayQuyt đang được xây dựng.</p>
      </footer>
    </>
  );
}

const LINK = "inline-flex min-h-11 items-center";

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
    <div className="ml-auto flex min-w-0 flex-wrap items-center justify-end gap-x-5">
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
          <Link to="/dang-ky" className={LINK}>
            Đăng ký
          </Link>
        </>
      )}
    </div>
  );
}
