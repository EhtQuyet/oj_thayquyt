import type { RoleCode } from "@thayquyt/contracts";
import { Link, Outlet } from "react-router";
import { useSession } from "../../lib/session.ts";
import { isAuthor } from "../../lib/teaching.ts";
import { NotHere } from "../../not-here.tsx";

/** Lối vào khu soạn. Quyền thật do API kiểm tra. */
export function TeachShell({ allow = isAuthor }: { allow?: (roles: RoleCode[]) => boolean }) {
  const session = useSession();
  if (session.status !== "user") return null;
  if (allow(session.user.roles)) return <Outlet />;
  return (
    <NotHere title="Khu này dành cho giáo viên">
      Tài khoản của bạn chưa có quyền soạn bài. <Link to="/khoa-hoc">Xem các khoá học</Link>
    </NotHere>
  );
}
