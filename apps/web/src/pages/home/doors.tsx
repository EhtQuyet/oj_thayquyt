import type { IconName } from "@thayquyt/ui";
import { ActionLink } from "../../primary-link.tsx";

const OPEN: [to: string, icon: IconName, label: string][] = [
  ["/tin-hoc/de-thi", "paper", "Đề thi"],
  ["/tin-hoc/trac-nghiem", "quiz", "Trắc nghiệm"],
  ["/tin-hoc/tai-lieu", "file", "Tài liệu"],
];
const MEMBER: typeof OPEN = [
  ["/tin-hoc/contest", "target", "Contest"],
  ["/tin-hoc/bai-nop", "bolt", "Bài nộp"],
  ["/tin-hoc/thanh-tich/bang-xep-hang", "trophy", "Xếp hạng"],
];

/** Các khu của Tin học không đủ chỗ ở thanh đáy điện thoại. Màn rộng đã có đủ trên menu. */
export function Doors({ signedIn }: { signedIn: boolean }) {
  return (
    <nav
      aria-label="Khu khác của Tin học"
      className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:hidden"
    >
      {[...OPEN, ...(signedIn ? MEMBER : [])].map(([to, icon, label]) => (
        <ActionLink key={to} to={to} icon={icon} className="justify-start">
          {label}
        </ActionLink>
      ))}
    </nav>
  );
}
