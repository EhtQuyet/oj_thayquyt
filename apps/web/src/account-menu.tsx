import type { BugColor } from "@thayquyt/contracts";
import { Icon, type IconName } from "@thayquyt/ui";
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router";
import { Face } from "./face.tsx";
import { logout } from "./lib/session.ts";

const ITEM = "flex min-h-11 items-center gap-3 px-4 font-medium no-underline hover:bg-nen";
export type AccountLink = [to: string, label: string, icon: IconName];

/** Tên người dùng, bấm vào thì mở các việc của riêng tài khoản. */
export function AccountMenu({
  name,
  quyt,
  photo,
  links,
}: {
  name: string;
  /** Học sinh có quả quýt của mình; người lớn thì dùng chữ cái đầu của tên. */
  quyt: BugColor | undefined;
  photo: string | null;
  links: AccountLink[];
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
        className="inline-flex min-h-11 min-w-0 cursor-pointer items-center gap-2 rounded-md px-1.5 font-semibold hover:bg-nen"
        onClick={() => {
          setOpen(!open);
          setFailed(false);
        }}
      >
        <Face photo={photo} color={quyt} name={name} />
        {/* Màn hẹp chỉ đủ chỗ cho tên gọi. */}
        <span className="max-w-24 truncate 2xl:hidden">{name.trim().split(/\s+/).at(-1)}</span>
        <span className="max-w-48 truncate max-2xl:hidden">{name}</span>
        <Icon name="open" />
      </button>
      {open && (
        <div
          id="viec-tai-khoan"
          className="tq-khung absolute top-full right-0 z-30 mt-2 w-64 overflow-clip py-2"
        >
          <ul>
            {links.map(([to, label, icon]) => (
              <li key={to}>
                <Link to={to} className={ITEM} onClick={() => setOpen(false)}>
                  <Icon name={icon} />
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
            <Icon name="leave" />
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
