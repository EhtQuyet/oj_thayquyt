import { type ReactNode, useEffect, useId, useRef } from "react";
import { IconButton } from "./button.tsx";

/** Hộp thoại chứa một biểu mẫu ngắn. Mở ra thì con trỏ đứng sẵn ở ô đầu tiên, Esc hoặc nút X để đóng. */
export function Dialog({
  title,
  wide = false,
  onClose,
  children,
}: {
  title: string;
  /** Biểu mẫu chia hai cột. */
  wide?: boolean;
  onClose: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const name = useId();
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    dialog?.querySelector<HTMLElement>("form :is(input, select, textarea)")?.focus();
    return () => dialog?.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className="tq-hop tq-hop-soan"
      data-rong={wide || undefined}
      aria-labelledby={name}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
    >
      <div className="tq-hop-dau">
        <h2 id={name} className="min-w-0 flex-1 text-xl wrap-anywhere">
          {title}
        </h2>
        <IconButton icon="close" label="Đóng" onClick={onClose} />
      </div>
      <div className="p-5 sm:p-6">{children}</div>
    </dialog>
  );
}
