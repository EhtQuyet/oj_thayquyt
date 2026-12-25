import { Button } from "@thayquyt/ui";
import { useEffect } from "react";
import { useRouteError } from "react-router";
import { reportError } from "../lib/report-error.ts";
import { NotHere } from "../not-here.tsx";

/** Thay cho nội dung trang khi giao diện hỏng, để không ai phải nhìn màn hình trắng. */
export function CrashPage() {
  const error = useRouteError();
  useEffect(() => reportError(error), [error]);
  return (
    <NotHere title="Trang này đang trục trặc">
      <p>Lỗi nằm ở hệ thống. Tải lại thường là chạy tiếp được.</p>
      <div className="mt-5 flex flex-wrap items-center gap-3">
        <Button onClick={() => window.location.reload()}>Tải lại trang</Button>
        {/* Tải trang mới hẳn, vì trạng thái đang giữ có thể chính là thứ gây lỗi. */}
        <a href="/">Về trang chủ</a>
      </div>
    </NotHere>
  );
}
