import { Link, Outlet } from "react-router";
import { Band } from "../../band.tsx";
import { useSession } from "../../lib/session.ts";
import { isAuthor } from "../../lib/teaching.ts";

/** Lối vào khu soạn. Quyền thật do API kiểm tra. */
export function TeachShell() {
  const session = useSession();
  if (session.status !== "user") return null;
  if (isAuthor(session.user.roles)) return <Outlet />;
  return (
    <Band className="py-10">
      <h1 className="text-4xl">Khu này dành cho giáo viên</h1>
      <p className="mt-3">
        Tài khoản của bạn chưa có quyền soạn bài. <Link to="/khoa-hoc">Xem các khoá học</Link>
      </p>
    </Band>
  );
}
