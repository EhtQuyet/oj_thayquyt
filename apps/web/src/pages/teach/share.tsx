import type { ShareAction, ShareStatus } from "@thayquyt/contracts";
import { Lamp } from "../../lamp.tsx";
import { useSession } from "../../lib/session.ts";

const LAMPS = {
  private: { den: undefined, text: "Chỉ mình bạn" },
  review: { den: "vang", text: "Chờ duyệt" },
  open: { den: "xanh", text: "Đang mở" },
} as const;

/** Bộ câu hỏi hay tài liệu này đã ra trước học sinh cả trang chưa. */
export function ShareLamp({ share }: { share: ShareStatus }) {
  const { den, text } = LAMPS[share];
  return <Lamp den={den}>{text}</Lamp>;
}

/** Người duyệt thì mở được luôn, giáo viên phải gửi duyệt. */
export function usePublisher() {
  const session = useSession();
  return (
    session.status === "user" &&
    session.user.roles.some((r) => r === "admin" || r === "content_editor")
  );
}

/** Các bước đi được từ trạng thái này. Giáo viên gửi duyệt, người duyệt thì mở luôn. */
export function useShareSteps() {
  const publisher = usePublisher();
  return ({ share, own }: { share: ShareStatus; own: boolean }) => {
    const steps: { action: ShareAction; label: string }[] = [];
    if (share !== "open" && (publisher || share === "private")) {
      steps.push({ action: "open", label: publisher ? "Mở cho học sinh" : "Gửi duyệt" });
    }
    if (share === "open") steps.push({ action: "close", label: "Đóng lại" });
    if (share === "review") {
      steps.push({ action: "close", label: own ? "Rút lại" : "Trả lại" });
    }
    return steps;
  };
}
