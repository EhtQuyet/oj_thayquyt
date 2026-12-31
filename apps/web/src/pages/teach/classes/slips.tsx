import type { NewAccount } from "@thayquyt/contracts";
import { ActionIcon, Button, Icon } from "@thayquyt/ui";
import { createPortal } from "react-dom";
import { downloadSheet } from "../../../lib/sheet.ts";

interface Props {
  className: string;
  accounts: NewAccount[];
  /** Đã in hoặc đã tải về. */
  onKept?: () => void;
}

/** In phiếu cắt cho từng em, hoặc tải cả danh sách về. */
export function SlipActions({ className, accounts, onKept }: Props) {
  return (
    <>
      <div className="flex flex-wrap gap-3">
        <Button
          className="gap-2"
          onClick={() => {
            window.print();
            onKept?.();
          }}
        >
          <Icon name="file" />
          In phiếu
        </Button>
        <Button
          variant="secondary"
          className="gap-2"
          onClick={() => {
            downloadSheet(`Tài khoản ${className}`, [
              ["Họ tên", "Tên tài khoản", "Mật khẩu lần đầu"],
              ...accounts.map((a) => [a.displayName, a.username, a.password]),
            ]);
            onKept?.();
          }}
        >
          <ActionIcon name="download" />
          Tải về Excel
        </Button>
      </div>
      {createPortal(
        <div className="tq-in">
          {accounts.map((a) => (
            <section key={a.id}>
              <p>
                <strong>{a.displayName}</strong> {className}
              </p>
              <p>Vào trang {location.host}, bấm Đăng nhập rồi gõ:</p>
              <dl>
                <dt>Tên tài khoản</dt>
                <dd>{a.username}</dd>
                <dt>Mật khẩu</dt>
                <dd>{a.password}</dd>
              </dl>
              <p>Lần đầu vào, em đặt mật khẩu mới của riêng mình. Đừng đưa phiếu cho bạn khác.</p>
            </section>
          ))}
        </div>,
        document.body,
      )}
    </>
  );
}
