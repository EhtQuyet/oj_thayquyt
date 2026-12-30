import type { Subject } from "@thayquyt/contracts";
import { MenuIcon, type MenuIconName } from "@thayquyt/ui";
import { Link, useLocation } from "react-router";
import { quizPath, subjectHome } from "./lib/subjects.ts";

interface Item {
  to: string;
  label: string;
  icon: MenuIconName;
  /** Đường dẫn khác cũng thuộc mục này. */
  also?: string[];
  /** Thanh đáy trên điện thoại chỉ đủ năm mục; mục còn lại vào từ trang chủ của môn. */
  phone?: false;
}
const COURSE = ["/khoa-hoc", "/hoc"];
const CLASS: Item = {
  to: "/lop",
  label: "Lớp",
  icon: "people",
  also: ["/bai-giao", "/thi"],
};

function ofSubject(subject: Subject, signedIn: boolean): Item[] {
  const base = subjectHome(subject);
  const home: Item = { to: base, label: "Trang chủ", icon: "home" };
  const courses: Item = { to: `${base}/khoa-hoc`, label: "Khoá học", icon: "book", also: COURSE };
  const documents: Item = { to: `${base}/tai-lieu`, label: "Tài liệu", icon: "file" };
  if (subject !== "informatics") {
    return [home, courses, { to: quizPath(subject), label: "Luyện tập", icon: "quiz" }, documents];
  }
  return [
    home,
    courses,
    { to: "/tin-hoc/luyen-tap", label: "Luyện tập", icon: "code" },
    { to: "/tin-hoc/scratch", label: "Scratch", icon: "block", also: ["/tin-hoc/du-an"] },
    {
      to: "/tin-hoc/de-thi",
      label: "Đề thi",
      icon: "paper",
      also: ["/tin-hoc/thi-thu"],
      phone: false,
    },
    ...(signedIn
      ? ([
          { to: "/tin-hoc/contest", label: "Contest", icon: "target", phone: false },
          { to: "/tin-hoc/bai-nop", label: "Bài nộp", icon: "bolt", phone: false },
          {
            to: "/tin-hoc/thanh-tich/bang-xep-hang",
            label: "Xếp hạng",
            icon: "trophy",
            also: ["/tin-hoc/thanh-tich"],
            phone: false,
          },
        ] satisfies Item[])
      : []),
    { ...documents, phone: false },
  ];
}

const under = (path: string, base: string) => path === base || path.startsWith(`${base}/`);

/** Mỗi môn một menu riêng; đứng ngoài các môn thì không có menu. Dưới 1024px nằm ở đáy màn hình. */
export function MainMenu({
  subject,
  signedIn,
  inClass,
}: {
  subject: Subject;
  signedIn: boolean;
  /** Người dạy không học trong lớp nào nên không cần mục Lớp. */
  inClass: boolean;
}) {
  const { pathname } = useLocation();
  const items = ofSubject(subject, signedIn);
  if (inClass) items.push(CLASS);
  const home = subjectHome(subject);
  const isHere = ({ to, also = [] }: Item) =>
    // Trang chủ chỉ sáng ở đúng trang đó.
    pathname === to ||
    (to !== home && under(pathname, to)) ||
    also.some((base) => under(pathname, base));
  return (
    <div className="tq-menu">
      {items.map((item) => (
        <Link
          key={item.to}
          to={item.to}
          className={`tq-muc-chinh ${item.phone === false ? "max-lg:hidden" : ""}`}
          aria-current={pathname === item.to ? "page" : isHere(item) ? "true" : undefined}
        >
          <span>
            <MenuIcon name={item.icon} />
          </span>
          {item.label}
        </Link>
      ))}
    </div>
  );
}
