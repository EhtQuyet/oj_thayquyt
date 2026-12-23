import { NavLink } from "react-router";
import { isTeacher } from "../../lib/classes.ts";
import { useSession } from "../../lib/session.ts";

/** Chuyển giữa các kệ của xưởng. NavLink tự đánh dấu kệ đang mở. */
export function WorkshopNav() {
  const session = useSession();
  const roles = session.status === "user" ? session.user.roles : [];
  const links = [
    ...(isTeacher(roles) ? [{ to: "/soan/lop", label: "Lớp" }] : []),
    { to: "/soan", label: "Khoá học", end: true },
    { to: "/soan/bai-tap", label: "Bài tập" },
    { to: "/soan/scratch", label: "Scratch" },
    ...(isTeacher(roles) ? [{ to: "/soan/trac-nghiem", label: "Trắc nghiệm" }] : []),
    { to: "/soan/cham", label: "Chấm dự án" },
    ...(roles.includes("admin") ? [{ to: "/quan-tri/may-cham", label: "Máy chấm" }] : []),
  ];
  return (
    <nav aria-label="Xưởng" className="mb-6 flex flex-wrap gap-x-6">
      {links.map(({ label, ...link }) => (
        <NavLink key={link.to} {...link} className="tq-muc-loc">
          {label}
        </NavLink>
      ))}
    </nav>
  );
}
