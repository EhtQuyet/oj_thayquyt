import { Button } from "@thayquyt/ui";
import { Navigate, Outlet, useLocation } from "react-router";
import { Loading } from "./loading.tsx";
import { restoreSession, useSession } from "./lib/session.ts";

/** Chỉ để dẫn đường cho người dùng; quyền thật do API kiểm tra ở mỗi request. */
export function RequireUser() {
  const session = useSession();
  const { pathname, search } = useLocation();
  if (session.status === "user") return <Outlet />;
  if (session.status === "guest") {
    return <Navigate to="/dang-nhap" replace state={{ from: pathname + search }} />;
  }
  if (session.status === "loading") {
    return <Loading page>Đang tải</Loading>;
  }
  return (
    <div role="alert" className="py-10">
      <p className="mb-4">Chưa kết nối được máy chủ. Kiểm tra mạng rồi thử lại.</p>
      <Button variant="secondary" onClick={() => void restoreSession()}>
        Tải lại
      </Button>
    </div>
  );
}
