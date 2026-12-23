import { Link, Outlet } from "react-router";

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
        <nav aria-label="Chính" className="mx-auto flex max-w-6xl items-center gap-6">
          <Link
            to="/"
            className="font-tieu inline-flex min-h-14 items-center text-xl font-bold text-muc no-underline"
          >
            ThayQuyt
          </Link>
        </nav>
      </header>
      <main id="noi-dung" className="px-4 pb-16 sm:px-8">
        <div className="mx-auto max-w-6xl">
          <Outlet />
        </div>
      </main>
      <footer className="border-t border-ke px-4 py-6 text-sm text-muc-nhat sm:px-8">
        <p className="mx-auto max-w-6xl">ThayQuyt đang được xây dựng, chưa mở đăng ký.</p>
      </footer>
    </>
  );
}
