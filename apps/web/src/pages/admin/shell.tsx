import type { RoleCode } from "@thayquyt/contracts";
import { Link, Outlet } from "react-router";
import { useSession } from "../../lib/session.ts";
import { NotHere } from "../../not-here.tsx";

/** Lối vào khu quản trị. Quyền thật do API kiểm tra. */
export function AdminShell({ roles }: { roles: RoleCode[] }) {
  const session = useSession();
  if (session.status !== "user") return null;
  if (session.user.roles.some((r) => roles.includes(r))) return <Outlet />;
  return (
    <NotHere title="Khu này dành cho quản trị viên">
      Tài khoản của bạn chưa có quyền xem. <Link to="/">Về trang chủ</Link>
    </NotHere>
  );
}
