import { Button } from "@thayquyt/ui";
import type { ReactNode } from "react";
import { Loading } from "./loading.tsx";
import type { LoadState } from "./lib/use-load.ts";

/** Trạng thái đang tải và lỗi, dùng chung cho các trang đọc dữ liệu. */
export function LoadView<T>({
  state,
  retry,
  what,
  page = false,
  children,
}: {
  state: LoadState<T>;
  retry: () => void;
  /** Tên thứ đang tải, ví dụ "khoá học". */
  what: string;
  /** Cả trang đang chờ: hiện quýt bot cỡ lớn. */
  page?: boolean;
  children: (data: T) => ReactNode;
}) {
  if (state.status === "ready") return children(state.data);
  const message =
    state.status === "loading" ? (
      <Loading page={page}>{`Đang tải ${what}`}</Loading>
    ) : (
      <div role="alert" className="tq-khung mt-5 p-6">
        <p className="mb-4">Chưa tải được {what}. Kiểm tra mạng rồi thử lại.</p>
        <Button variant="secondary" onClick={retry}>
          Tải lại
        </Button>
      </div>
    );
  return page ? <div className="tq-mo">{message}</div> : message;
}
