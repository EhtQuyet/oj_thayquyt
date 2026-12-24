import { Button, Dialog, Icon } from "@thayquyt/ui";
import { type ReactNode, useState } from "react";

/** Nút tạo mới: biểu mẫu mở trong hộp thoại nên danh sách đứng yên. */
export function CreateButton({
  label,
  wide,
  children,
}: {
  /** Chữ trên nút, cũng là tên hộp thoại. */
  label: string;
  wide?: boolean;
  children: (close: () => void) => ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  return (
    <>
      <Button className="gap-2" aria-haspopup="dialog" onClick={() => setOpen(true)}>
        <Icon name="plus" />
        {label}
      </Button>
      {open && (
        <Dialog title={label} wide={wide} onClose={close}>
          {children(close)}
        </Dialog>
      )}
    </>
  );
}
