import { ConfirmDialog } from "@thayquyt/ui";
import { type ReactNode, useEffect } from "react";
import { useBlocker } from "react-router";

/**
 * Hỏi lại trước khi rời trang lúc còn nội dung chưa lưu. Trả về hộp thoại để đặt vào trang;
 * khi đóng tab thì trình duyệt tự hỏi bằng hộp của nó.
 */
export function useLeaveGuard(
  unsaved: boolean,
  words = {
    title: "Còn nội dung chưa lưu",
    text: "Rời trang này thì phần vừa sửa sẽ mất.",
  },
): ReactNode {
  const blocker = useBlocker(unsaved);
  useEffect(() => {
    if (!unsaved) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [unsaved]);
  if (blocker.state !== "blocked") return null;
  return (
    <ConfirmDialog
      {...words}
      action="Rời trang"
      onAnswer={(yes) => (yes ? blocker.proceed() : blocker.reset())}
    />
  );
}
