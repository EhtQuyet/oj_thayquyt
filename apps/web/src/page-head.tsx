import { Art, type ArtName, Icon, type IconName } from "@thayquyt/ui";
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

export function BackLink({ to, label }: { to: string; label: ReactNode }) {
  return (
    <Link to={to} className="tq-ve">
      <Icon name="next" />
      <span className="min-w-0 wrap-anywhere">{label}</span>
    </Link>
  );
}

/** Bảng đầu trang của học sinh: màu và hình theo khu đang đứng. Hình khác thì truyền `art`. */
export function PageHead({
  title,
  back,
  lead,
  actions,
  art,
  children,
}: Props & { art?: ArtName; children?: ReactNode }) {
  const section = sectionOf(useLocation().pathname);
  return (
    <div className="tq-mo tq-bang-dau">
      <div className="min-w-0">
        {back && <BackLink {...back} />}
        <h1 className="wrap-anywhere">{title}</h1>
        {lead && <div className="mt-0.5 max-w-prose">{lead}</div>}
        {children}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-x-5 gap-y-3">{actions}</div>}
      <Art name={art ?? SECTIONS[section].art} size={80} />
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
  tabs,
  children,
}: Props & {
  icon?: IconName;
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
        <span className="tq-o-hinh max-sm:hidden">
          <Icon name={icon ?? SECTIONS[section].icon} />
        </span>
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
