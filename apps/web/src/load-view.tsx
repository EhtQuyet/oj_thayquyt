import { Button } from "@thayquyt/ui";
import type { ReactNode } from "react";
import { Band } from "./band.tsx";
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
  /** Đang tải cả trang: chờ trong phần mở đầu để bố cục không nhảy. */
  page?: boolean;
  children: (data: T) => ReactNode;
}) {
  if (state.status === "ready") return children(state.data);
  const message =
    state.status === "loading" ? (
      <p role="status" className="py-10 text-muc-nhat">
        Đang tải {what}
      </p>
    ) : (
      <div role="alert" className="py-10">
        <p className="mb-4">Chưa tải được {what}. Kiểm tra mạng rồi thử lại.</p>
        <Button variant="secondary" onClick={retry}>
          Tải lại
        </Button>
      </div>
    );
  return page ? <Band>{message}</Band> : message;
}
