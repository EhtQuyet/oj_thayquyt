import { Icon } from "@thayquyt/ui";
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router";
import { logout } from "./lib/session.ts";

const ITEM = "flex min-h-11 items-center px-4 no-underline hover:bg-nen";

/** Tên người dùng, bấm vào thì mở các việc của riêng tài khoản. */
export function AccountMenu({
  name,
  links,
}: {
  name: string;
  links: [to: string, label: string][];
}) {
  const [open, setOpen] = useState(false);
  const [failed, setFailed] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const navigate = useNavigate();

  useEffect(() => {
    if (!open) return;
    const away = (e: Event) => {
      if (e.target instanceof Node && !box.current?.contains(e.target)) setOpen(false);
    };
    const escape = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      button.current?.focus();
    };
    document.addEventListener("pointerdown", away);
    document.addEventListener("focusin", away);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("focusin", away);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);

  async function leave() {
    setFailed(false);
    try {
      await logout();
      await navigate("/");
    } catch {
      setFailed(true);
    }
  }

  return (
    <div ref={box} className="relative min-w-0">
      <button
        ref={button}
        type="button"
        aria-expanded={open}
        aria-controls="viec-tai-khoan"
        aria-label={name}
        className="inline-flex min-h-11 max-w-28 min-w-0 cursor-pointer items-center gap-1 sm:max-w-48"
        onClick={() => {
          setOpen(!open);
          setFailed(false);
        }}
      >
        {/* Màn hẹp chỉ đủ chỗ cho tên gọi. */}
        <span className="truncate lg:hidden">{name.trim().split(/\s+/).at(-1)}</span>
        <span className="truncate max-lg:hidden">{name}</span>
        <Icon name="open" />
      </button>
      {open && (
        <div
          id="viec-tai-khoan"
          className="tq-khung absolute top-full right-0 z-30 w-60 overflow-clip border-vien py-1"
        >
          <ul>
            {links.map(([to, label]) => (
              <li key={to}>
                <Link to={to} className={ITEM} onClick={() => setOpen(false)}>
                  {label}
                </Link>
              </li>
            ))}
          </ul>
          <button
            type="button"
            className={`${ITEM} w-full cursor-pointer border-t border-ke`}
            onClick={() => void leave()}
          >
            Đăng xuất
          </button>
          {failed && (
            <p role="alert" className="px-4 pb-3 text-sm text-but-do">
              Chưa đăng xuất được, máy này vẫn đang đăng nhập. Kiểm tra mạng rồi thử lại.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
