import { CODING_SUBJECT, cppPath, errorNotebookPath, type Subject } from "@thayquyt/contracts";
import { Icon, MenuIcon, type MenuIconName } from "@thayquyt/ui";
import { useId } from "react";
import { Link, useLocation } from "react-router";
import { useMenuPath } from "./lib/here.ts";
import { gamesPath, masteryPath, quizPath, reviewPath, subjectHome } from "./lib/subjects.ts";
import { usePopover } from "./lib/use-popover.ts";

interface Item {
  to: string;
  label: string;
  icon: MenuIconName;
  /** Đường dẫn khác cũng thuộc mục này. */
  also?: string[];
}
interface Group {
  label: string;
  icon: MenuIconName;
  items: Item[];
}

const CLASS: Item = { to: "/lop", label: "Lớp", icon: "people", also: ["/bai-giao", "/thi"] };
const CPP: Item = { to: cppPath, label: "Lộ trình C++", icon: "signpost" };
const NOTEBOOK: Item = { to: errorNotebookPath, label: "Sổ tay lỗi sai", icon: "notebook" };
/** Bảng tin nằm ở trang chủ, nên đọc tin thì mục Trang chủ sáng. */
const NEWS = "/tin-hoc/bang-tin";
const CODE: Item = { to: "/tin-hoc/luyen-tap", label: "Luyện tập", icon: "code" };
const SCRATCH: Item = {
  to: "/tin-hoc/scratch",
  label: "Scratch",
  icon: "block",
  also: ["/tin-hoc/du-an"],
};
const PAPERS: Item = {
  to: "/tin-hoc/de-thi",
  label: "Đề thi",
  icon: "paper",
  also: ["/tin-hoc/thi-thu"],
};
const CONTESTS: Item = { to: "/tin-hoc/contest", label: "Contest", icon: "target" };
const SENT: Item = { to: "/tin-hoc/bai-nop", label: "Bài nộp", icon: "bolt" };
const RANKS: Item = {
  to: "/tin-hoc/thanh-tich/bang-xep-hang",
  label: "Xếp hạng",
  icon: "trophy",
};
const BADGES: Item = { to: "/tin-hoc/thanh-tich", label: "Thành tích", icon: "medal" };

const under = (path: string, base: string) => path === base || path.startsWith(`${base}/`);

/** Mục đang mở: đường dẫn khớp dài nhất thắng, để trang con không làm sáng hai mục. */
function currentOf(items: Item[], pathname: string): Item | undefined {
  let best: Item | undefined;
  let length = 0;
  for (const item of items) {
    for (const path of [item.to, ...(item.also ?? [])]) {
      if (path.length > length && under(pathname, path)) {
        best = item;
        length = path.length;
      }
    }
  }
  return best;
}

function MainLink({
  item: { to, label, icon },
  current,
  className = "",
}: {
  item: Item;
  current: boolean;
  className?: string;
}) {
  const { pathname } = useLocation();
  return (
    <Link
      to={to}
      className={`tq-muc-chinh ${className}`}
      aria-current={pathname === to ? "page" : current ? "true" : undefined}
    >
      <span>
        <MenuIcon name={icon} />
      </span>
      {label}
    </Link>
  );
}

/** Nút mở ra vài mục: thả xuống trên máy tính, bật lên từ thanh đáy trên điện thoại. */
function MenuGroup({ label, icon, items, className }: Group & { className: string }) {
  const { pathname } = useLocation();
  const at = useMenuPath();
  const { open, setOpen, box, button } = usePopover();
  const id = useId();
  const current = currentOf(items, at);
  return (
    <div ref={box} className={`tq-nhom-menu ${className}`}>
      <button
        ref={button}
        type="button"
        className="tq-muc-chinh"
        aria-expanded={open}
        aria-controls={id}
        aria-current={current ? "true" : undefined}
        onClick={() => setOpen(!open)}
      >
        <span>
          <MenuIcon name={icon} />
        </span>
        {label}
        <Icon name="open" />
      </button>
      <ul id={id} hidden={!open} className="tq-khung">
        {items.map((item) => (
          <li key={item.to}>
            <Link
              to={item.to}
              aria-current={pathname === item.to ? "page" : item === current ? "true" : undefined}
              onClick={() => setOpen(false)}
            >
              <MenuIcon name={item.icon} />
              {item.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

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
  const { key } = useLocation();
  const at = useMenuPath();
  const base = subjectHome(subject);
  const home: Item = { to: base, label: "Trang chủ", icon: "home" };
  const courses: Item = {
    to: `${base}/khoa-hoc`,
    label: "Khoá học",
    icon: "book",
    also: ["/khoa-hoc", "/hoc"],
  };
  const documents: Item = { to: `${base}/tai-lieu`, label: "Tài liệu", icon: "file" };
  const quizzes: Item = {
    to: quizPath(subject),
    label: "Luyện tập",
    icon: "quiz",
    also: [reviewPath(subject), masteryPath(subject), gamesPath(subject)],
  };
  const classes = inClass ? [CLASS] : [];

  if (subject !== CODING_SUBJECT) {
    const items = [courses, quizzes, documents, ...classes];
    const current = currentOf(items, at);
    return (
      <div className="tq-menu">
        <MainLink item={home} current={false} />
        {items.map((item) => (
          <MainLink key={item.to} item={item} current={item === current} />
        ))}
      </div>
    );
  }

  const theory: Item = { ...quizzes, label: "Trắc nghiệm" };
  const mine = <T,>(...items: T[]) => (signedIn ? items : []);
  // Máy tính đủ chỗ nên bày hết các mục hay dùng, chỉ gom vài mục phụ.
  const wide = [
    courses,
    CODE,
    theory,
    SCRATCH,
    ...mine(CONTESTS, SENT, { ...RANKS, also: [BADGES.to] }),
    ...classes,
  ];
  const more = [CPP, PAPERS, documents, ...mine(NOTEBOOK)];
  // Thanh đáy điện thoại chỉ đủ năm ô.
  const groups: Group[] = [
    { label: "Học tập", icon: "book", items: [courses, CPP, documents] },
    {
      label: "Luyện tập",
      icon: "code",
      items: [{ ...CODE, label: "Bài tập code" }, SCRATCH, theory],
    },
    { label: "Thi", icon: "target", items: [PAPERS, ...mine(CONTESTS)] },
    {
      label: "Thêm",
      icon: "cards",
      items: [
        ...classes,
        ...mine(SENT, NOTEBOOK, RANKS, BADGES),
        { to: "/", label: "Chọn môn học", icon: "cards" },
      ],
    },
  ];
  const current = currentOf(wide, at);
  return (
    // Chuyển trang thì nhóm đang mở tự đóng.
    <div className="tq-menu" key={key}>
      <MainLink item={home} current={under(at, NEWS)} />
      {wide.map((item) => (
        <MainLink key={item.to} item={item} current={item === current} className="max-lg:hidden" />
      ))}
      <MenuGroup label="Thêm" icon="cards" items={more} className="max-lg:hidden" />
      {groups.map((group) => (
        <MenuGroup key={group.label} {...group} className="lg:hidden" />
      ))}
    </div>
  );
}
