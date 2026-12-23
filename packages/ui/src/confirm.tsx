import { type ReactNode, useEffect, useRef, useState } from "react";
import { Button } from "./button.tsx";

interface Question {
  title: string;
  text: string;
  /** Chữ trên nút đồng ý, là động từ của việc sắp làm. */
  action: string;
}

/** Hộp hỏi lại trước việc khó quay lui. Esc hoặc bấm Thôi là không làm. */
export function ConfirmDialog({
  title,
  text,
  action,
  onAnswer,
}: Question & { onAnswer: (yes: boolean) => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className="tq-giay tq-hop"
      aria-labelledby="hop-hoi"
      onCancel={(e) => {
        e.preventDefault();
        onAnswer(false);
      }}
    >
      <h2 id="hop-hoi" className="text-2xl wrap-anywhere">
        {title}
      </h2>
      <p className="mt-2">{text}</p>
      <div className="mt-5 flex flex-wrap justify-end gap-3">
        <Button variant="secondary" autoFocus onClick={() => onAnswer(false)}>
          Thôi
        </Button>
        <Button variant="danger" onClick={() => onAnswer(true)}>
          {action}
        </Button>
      </div>
    </dialog>
  );
}

/** Trả về hàm hỏi (chờ được câu trả lời) và hộp thoại để đặt vào trang. */
export function useConfirm(): [(question: Question) => Promise<boolean>, ReactNode] {
  const [open, setOpen] = useState<(Question & { resolve: (yes: boolean) => void }) | null>(null);
  const ask = (question: Question) =>
    new Promise<boolean>((resolve) => setOpen({ ...question, resolve }));
  const dialog = open && (
    <ConfirmDialog
      title={open.title}
      text={open.text}
      action={open.action}
      onAnswer={(yes) => {
        setOpen(null);
        open.resolve(yes);
      }}
    />
  );
  return [ask, dialog];
}
