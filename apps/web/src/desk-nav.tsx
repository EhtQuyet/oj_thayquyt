import type { Desk, RoleCode } from "@thayquyt/contracts";
import { Icon, type IconName } from "@thayquyt/ui";
import { useState } from "react";
import { Link, useLocation } from "react-router";
import { canSupport } from "./lib/admin.ts";
import { isTeacher } from "./lib/classes.ts";
import { canPost } from "./lib/community.ts";
import { canHost } from "./lib/contests.ts";
import { useDesk } from "./lib/desk.ts";
import { sectionOf } from "./lib/khu.ts";
import { useSession } from "./lib/session.ts";
import { isAuthor } from "./lib/teaching.ts";

interface Item {
  to: string;
  label: string;
  icon: IconName;
  /** Các đường dẫn con cũng thuộc mục này. */
  also?: string[];
  count?: keyof Desk;
  /** Đọc kèm con số, ví dụ "3 dự án Scratch chờ chấm". */
  waiting?: string;
}

const isAdmin = (roles: RoleCode[]) => roles.includes("admin");
const GROUPS: { name: string; items: (Item & { show: (roles: RoleCode[]) => boolean })[] }[] = [
  {
    name: "Dạy học",
    items: [
      {
        to: "/soan/lop",
        label: "Lớp",
        icon: "people",
        also: ["/soan/bai-giao", "/soan/ky-thi", "/soan/luot"],
        show: isTeacher,
      },
      { to: "/soan/contest", label: "Contest", icon: "target", show: canHost },
      {
        to: "/soan/cham",
        label: "Chấm dự án",
        icon: "grade",
        count: "grading",
        waiting: "dự án Scratch chờ chấm",
        show: isAuthor,
      },
    ],
  },
  {
    name: "Kho nội dung",
    items: [
      {
        to: "/soan",
        label: "Khoá học",
        icon: "book",
        also: ["/soan/khoa", "/soan/bai"],
        count: "courses",
        waiting: "khoá học chờ duyệt",
        show: isAuthor,
      },
      {
        to: "/soan/bai-tap",
        label: "Bài tập code",
        icon: "code",
        count: "problems",
        waiting: "bài tập code chờ duyệt",
        show: isAuthor,
      },
      {
        to: "/soan/scratch",
        label: "Bài Scratch",
        icon: "block",
        count: "scratch",
        waiting: "bài Scratch chờ duyệt",
        show: isAuthor,
      },
      { to: "/soan/trac-nghiem", label: "Trắc nghiệm", icon: "quiz", show: isTeacher },
      { to: "/soan/bang-tin", label: "Bảng tin", icon: "news", show: canPost },
    ],
  },
  {
    name: "Hệ thống",
    items: [
      { to: "/quan-tri", label: "Tổng quan", icon: "cards", show: isAdmin },
      { to: "/quan-tri/nguoi-dung", label: "Tài khoản", icon: "person", show: canSupport },
      { to: "/quan-tri/so-lieu", label: "Số liệu", icon: "chart", show: isAdmin },
      { to: "/quan-tri/nhat-ky", label: "Nhật ký", icon: "clock", show: isAdmin },
      { to: "/quan-tri/may-cham", label: "Máy chấm", icon: "chip", show: isAdmin },
      { to: "/quan-tri/bot", label: "Bot hỏi đáp", icon: "chat", show: isAdmin },
    ],
  },
];

const groupsFor = (roles: RoleCode[]) =>
  GROUPS.map(({ name, items }) => ({ name, items: items.filter((i) => i.show(roles)) })).filter(
    ({ items }) => items.length > 0,
  );
/** Trang đầu tiên của khu quản lý, null khi tài khoản không có việc gì ở đó. */
export const deskHome = (roles: RoleCode[]) => groupsFor(roles)[0]?.items[0]?.to ?? null;
/** Các việc đang chờ người này làm, bỏ mục có số 0. */
export const deskTasks = (roles: RoleCode[], desk: Desk) =>
  groupsFor(roles)
    .flatMap((group) => group.items)
    .map(({ to, count, waiting }) => ({ to, waiting, count: count ? desk[count] : 0 }))
    .filter(({ count }) => count > 0);
export const inDesk = (path: string) => /^\/(soan|quan-tri)(\/|$)/.test(path);

const under = (path: string, base: string) => path === base || path.startsWith(`${base}/`);
/** Gốc của khu chỉ khớp đúng chính nó và các đường dẫn khai trong `also`. */
const isHere = (path: string, { to, also = [] }: Item) =>
  (to === "/soan" || to === "/quan-tri" ? path === to : under(path, to)) ||
  also.some((base) => under(path, base));

/** Thanh bên của khu quản lý. Màn dưới 1280px và trang soạn bài thu lại thành một nút. */
export function DeskNav() {
  const session = useSession();
  const { pathname } = useLocation();
  const [openAt, setOpenAt] = useState<string | null>(null);
  const roles = session.status === "user" ? session.user.roles : [];
  const desk = useDesk(isAuthor(roles) ? pathname : null);
  const groups = groupsFor(roles);
  const items = groups.flatMap((g) => g.items);
  // Người hỗ trợ chỉ có một nơi để tới, thanh một mục là thừa.
  if (items.length < 2) return null;

  const here = items.find((i) => isHere(pathname, i));
  // Trang soạn bài có ba cột, cần hết bề ngang.
  const narrow = under(pathname, "/soan/bai");
  const open = openAt === pathname;
  return (
    <nav aria-label="Quản lý" className="tq-ben" data-gon={narrow || undefined}>
      <button
        type="button"
        className="tq-ben-nut"
        aria-expanded={open}
        aria-controls="muc-quan-ly"
        onClick={() => setOpenAt(open ? null : pathname)}
      >
        <Icon name="menu" />
        {here?.label ?? "Quản lý"}
      </button>
      <div id="muc-quan-ly" data-mo={open || undefined}>
        {groups.map(({ name, items: own }) => (
          <section key={name} aria-label={name}>
            <h2>{name}</h2>
            <ul>
              {own.map((item) => {
                const count = item.count ? (desk?.[item.count] ?? 0) : 0;
                return (
                  <li key={item.to} data-khu={sectionOf(item.to)}>
                    <Link
                      to={item.to}
                      aria-current={item === here ? "page" : undefined}
                      onClick={() => setOpenAt(null)}
                    >
                      <Icon name={item.icon} />
                      {item.label}
                      {count > 0 && (
                        <b>
                          {count}
                          <span className="sr-only"> {item.waiting}</span>
                        </b>
                      )}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
    </nav>
  );
}
