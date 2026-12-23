import { Link, Outlet } from "react-router";
import { useSession } from "../../lib/session.ts";
import { isAuthor } from "../../lib/teaching.ts";

/** Khung khu soạn: chữ gọn, không minh hoạ. Quyền thật do API kiểm tra. */
export function TeachShell() {
  const session = useSession();
  if (session.status !== "user") return null;
  if (!isAuthor(session.user.roles)) {
    return (
      <div className="py-10">
        <h1 className="text-4xl">Khu này dành cho giáo viên</h1>
        <p className="mt-3">
          Tài khoản của bạn chưa có quyền soạn bài. <Link to="/khoa-hoc">Xem các khoá học</Link>
        </p>
      </div>
    );
  }
  return (
    <div data-khoi="nghe" className="py-8 text-(length:--co-chu)">
      <Outlet />
    </div>
  );
}
