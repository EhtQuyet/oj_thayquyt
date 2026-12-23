import { NavLink } from "react-router";
import { useSession } from "../../lib/session.ts";

/** Chuyển giữa các kệ của xưởng. NavLink tự đánh dấu kệ đang mở. */
export function WorkshopNav() {
  const session = useSession();
  const admin = session.status === "user" && session.user.roles.includes("admin");
  const links = [
    { to: "/soan", label: "Khoá học", end: true },
    { to: "/soan/bai-tap", label: "Bài tập" },
    { to: "/soan/scratch", label: "Scratch" },
    { to: "/soan/cham", label: "Chấm dự án" },
    ...(admin ? [{ to: "/quan-tri/may-cham", label: "Máy chấm" }] : []),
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
