import { ActionIcon, MenuIcon, type MenuIconName } from "@thayquyt/ui";
import type { ReactNode } from "react";
import { Link, useLocation } from "react-router";
import { SECTIONS, sectionOf } from "./lib/khu.ts";

interface Props {
  title: ReactNode;
  /** Đường về trang cha, đứng trên tên trang. */
  back?: { to: string; label: ReactNode };
  /** Một câu dưới tên trang. */
  lead?: ReactNode;
  /** Nút hoặc liên kết, nằm bên phải tên trang; màn hẹp thì xuống dưới. */
  actions?: ReactNode;
}

type Look =
  | { icon: MenuIconName; mark?: never; framed?: never }
  | { mark: ReactNode; icon?: never; framed?: never }
  | { framed: true; icon?: never; mark?: never };

export function BackLink({ to, label }: { to: string; label: ReactNode }) {
  return (
    <Link to={to} className="tq-ve">
      <ActionIcon name="left" />
      <span className="min-w-0 wrap-anywhere">{label}</span>
    </Link>
  );
}

/**
 * Đầu trang của học sinh: tên trang, một câu và việc của trang.
 * Luôn là khung màu có hình: `icon` (hình ở menu) hoặc `mark` (hình riêng của trang), nên kiểu
 * dữ liệu bắt phải khai một trong hai. Thanh lọc đứng ngay sau thì dính liền vào khung.
 * `framed` chỉ dùng khi đầu trang đã nằm sẵn trong một khung khác.
 */
export function PageHead({
  title,
  back,
  lead,
  actions,
  icon,
  mark = icon && <MenuIcon name={icon} size={48} />,
  children,
}: Props & Look & { children?: ReactNode }) {
  return (
    <div className="tq-mo tq-bang-dau" data-khu={mark ? "" : undefined}>
      {mark && <span className="tq-hinh-khu">{mark}</span>}
      <div className="tq-ten-trang">
        {back && <BackLink {...back} />}
        <h1 className="wrap-anywhere">{title}</h1>
        {lead && <div className="mt-0.5 max-w-prose">{lead}</div>}
        {children}
      </div>
      {actions && <div className="tq-viec-trang">{actions}</div>}
    </div>
  );
}

/** Đầu trang của khu quản lý: một khung gọn, các phần của trang nằm ở mép dưới khung. */
export function DeskHead({
  title,
  back,
  lead,
  actions,
  icon,
  mark,
  tabs,
  children,
}: Props & {
  icon?: MenuIconName;
  /** Hình thay cho biểu tượng, ví dụ ảnh của một người. */
  mark?: ReactNode;
  /** Dãy phần của trang, từ `useSection`. */
  tabs?: ReactNode;
  /** Trạng thái và việc của cả trang, đứng giữa tên trang và dãy phần. */
  children?: ReactNode;
}) {
  const section = sectionOf(useLocation().pathname);
  return (
    <div className="tq-dau-ban">
      {back && <BackLink {...back} />}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        {mark ?? (
          <span className="tq-o-hinh max-sm:hidden">
            <MenuIcon name={icon ?? SECTIONS[section].icon} size={28} />
          </span>
        )}
        <div className="min-w-0 flex-1 basis-60">
          <h1 className="text-2xl wrap-anywhere">{title}</h1>
          {lead && <div className="text-muc-nhat">{lead}</div>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-3">{actions}</div>}
      </div>
      {children}
      {tabs}
    </div>
  );
}
