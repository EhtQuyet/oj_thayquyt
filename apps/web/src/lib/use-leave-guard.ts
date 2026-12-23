import { useEffect } from "react";
import { useBlocker } from "react-router";

/** Hỏi lại trước khi rời trang lúc còn nội dung chưa lưu, cả khi bấm liên kết lẫn khi đóng tab. */
export function useLeaveGuard(unsaved: boolean) {
  const blocker = useBlocker(unsaved);
  useEffect(() => {
    if (blocker.state !== "blocked") return;
    if (window.confirm("Nội dung chưa lưu sẽ mất. Rời trang này?")) blocker.proceed();
    else blocker.reset();
  }, [blocker]);
  useEffect(() => {
    if (!unsaved) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [unsaved]);
}
