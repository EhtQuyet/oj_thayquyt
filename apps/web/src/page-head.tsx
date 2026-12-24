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
  /** Nút hoặc liên kết, nằm dưới câu dẫn ở trang công khai, bên phải tên trang ở khu quản lý. */
  actions?: ReactNode;
}

function Back({ to, label }: { to: string; label: ReactNode }) {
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
        {back && <Back {...back} />}
        <h1 className="wrap-anywhere">{title}</h1>
        {lead && <div className="mt-1.5 max-w-prose sm:text-lg">{lead}</div>}
        {actions && (
          <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-3">{actions}</div>
        )}
        {children}
      </div>
      <Art name={art ?? SECTIONS[section].art} size={128} />
    </div>
  );
}

/** Đầu trang của khu quản lý: gọn một hàng, nhường chỗ cho dữ liệu. */
export function DeskHead({ title, back, lead, actions, icon }: Props & { icon?: IconName }) {
  const section = sectionOf(useLocation().pathname);
  return (
    <div className="tq-mo">
      {back && <Back {...back} />}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <span className="tq-o-hinh max-sm:hidden">
          <Icon name={icon ?? SECTIONS[section].icon} />
        </span>
        <div className="min-w-0 flex-1 basis-60">
          <h1 className="text-3xl wrap-anywhere">{title}</h1>
          {lead && <div className="text-muc-nhat">{lead}</div>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-3">{actions}</div>}
      </div>
    </div>
  );
}
