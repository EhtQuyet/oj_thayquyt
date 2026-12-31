import { CODING_SUBJECT, type Desk, type RoleCode } from "@thayquyt/contracts";
import { Icon, MenuIcon, type MenuIconName, SelectField } from "@thayquyt/ui";
import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import { canSupport } from "./lib/admin.ts";
import { isTeacher } from "./lib/classes.ts";
import { canPost } from "./lib/community.ts";
import { canHost } from "./lib/contests.ts";
import { useDesk } from "./lib/desk.ts";
import { setTeachingSubject, useTeachingSubject } from "./lib/here.ts";
import { readSubject, subjectOptions } from "./lib/subjects.ts";
import { canCompile } from "./lib/papers.ts";
import { useSession } from "./lib/session.ts";
import { isAuthor } from "./lib/teaching.ts";

interface Item {
  to: string;
  label: string;
  icon: MenuIconName;
  /** Các đường dẫn con cũng thuộc mục này. */
  also?: string[];
  count?: keyof Desk;
  /** Chỉ môn Tin học có. */
  coding?: true;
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
      { to: "/soan/contest", label: "Contest", icon: "target", coding: true, show: canHost },
      {
        to: "/soan/cham",
        label: "Chấm dự án",
        coding: true,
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
        coding: true,
        icon: "code",
        count: "problems",
        waiting: "bài tập code chờ duyệt",
        show: isAuthor,
      },
      { to: "/soan/de-thi", label: "Đề thi", icon: "paper", coding: true, show: canCompile },
      {
        to: "/soan/scratch",
        label: "Bài Scratch",
        coding: true,
        icon: "block",
        count: "scratch",
        waiting: "bài Scratch chờ duyệt",
        show: isAuthor,
      },
      {
        to: "/soan/trac-nghiem",
        label: "Trắc nghiệm",
        icon: "quiz",
        count: "quizzes",
        waiting: "bộ trắc nghiệm chờ duyệt",
        show: isAuthor,
      },
      { to: "/soan/ngan-hang", label: "Ngân hàng câu hỏi", icon: "notebook", show: isAuthor },
      {
        to: "/soan/tai-lieu",
        label: "Tài liệu",
        icon: "file",
        count: "documents",
        waiting: "tài liệu chờ duyệt",
        show: isAuthor,
      },
      { to: "/soan/bang-tin", label: "Bảng tin", icon: "news", show: canPost },
    ],
  },
  {
    name: "Hệ thống",
    items: [
      { to: "/quan-tri", label: "Tổng quan", icon: "cards", show: isAdmin },
      { to: "/quan-tri/mon-hoc", label: "Môn học", icon: "books", show: isAdmin },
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
export const deskHome = (roles: RoleCode[]) =>
  isAdmin(roles) ? "/quan-tri" : (groupsFor(roles)[0]?.items[0]?.to ?? null);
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

/** Thanh bên của khu quản lý. Màn dưới 1280px thu lại thành một nút. */
export function DeskNav() {
  const session = useSession();
  const { pathname } = useLocation();
  const [openAt, setOpenAt] = useState<string | null>(null);
  const roles = session.status === "user" ? session.user.roles : [];
  const desk = useDesk(isAuthor(roles) ? pathname : null);
  const rememberedSubject = useTeachingSubject();
  const subject = under(pathname, "/soan/bai-tap") ? CODING_SUBJECT : rememberedSubject;
  const navigate = useNavigate();
  const all = groupsFor(roles);
  const groups = all
    .map(({ name, items }) => ({
      name,
      items: items.filter((i) => !i.coding || !subject || subject === "informatics"),
    }))
    .filter(({ items }) => items.length > 0);
  const items = all.flatMap((g) => g.items);
  // Người hỗ trợ chỉ có một nơi để tới, thanh một mục là thừa.
  if (items.length < 2) return null;

  const here = items.find((i) => isHere(pathname, i));
  const open = openAt === pathname;
  return (
    <nav aria-label="Quản lý" className="tq-ben">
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
        {isAuthor(roles) && (
          <SelectField
            name="mon"
            label="Đang soạn môn"
            value={subject ?? ""}
            onChange={(e) => {
              const next = readSubject(e.target.value);
              setTeachingSubject(next);
              // Đang ở mục chỉ Tin học có mà sang môn khác thì về kệ khoá học.
              if (here?.coding && next && next !== "informatics") void navigate("/soan");
            }}
          >
            <option value="">Mọi môn</option>
            {subjectOptions().map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </SelectField>
        )}
        {groups.map(({ name, items: own }) => (
          <section key={name} aria-label={name}>
            <h2>{name}</h2>
            <ul>
              {own.map((item) => {
                const count = item.count ? (desk?.[item.count] ?? 0) : 0;
                return (
                  <li key={item.to}>
                    <Link
                      to={item.to}
                      aria-current={item === here ? "page" : undefined}
                      onClick={() => setOpenAt(null)}
                    >
                      <MenuIcon name={item.icon} />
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
