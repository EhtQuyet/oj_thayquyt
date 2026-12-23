import { NavLink } from "react-router";
import { canSupport } from "../../lib/admin.ts";
import { isTeacher } from "../../lib/classes.ts";
import { useSession } from "../../lib/session.ts";
import { isAuthor } from "../../lib/teaching.ts";

/** Chuyển giữa các kệ của xưởng. NavLink tự đánh dấu kệ đang mở. */
export function WorkshopNav() {
  const session = useSession();
  const roles = session.status === "user" ? session.user.roles : [];
  const links = [
    ...(isTeacher(roles) ? [{ to: "/soan/lop", label: "Lớp" }] : []),
    ...(isAuthor(roles)
      ? [
          { to: "/soan", label: "Khoá học", end: true },
          { to: "/soan/bai-tap", label: "Bài tập" },
          { to: "/soan/scratch", label: "Scratch" },
        ]
      : []),
    ...(isTeacher(roles) ? [{ to: "/soan/trac-nghiem", label: "Trắc nghiệm" }] : []),
    ...(isAuthor(roles) ? [{ to: "/soan/cham", label: "Chấm dự án" }] : []),
    ...(canSupport(roles) ? [{ to: "/quan-tri/nguoi-dung", label: "Tài khoản" }] : []),
    ...(roles.includes("admin")
      ? [
          { to: "/quan-tri/nhat-ky", label: "Nhật ký" },
          { to: "/quan-tri/may-cham", label: "Máy chấm" },
        ]
      : []),
  ];
  // Người hỗ trợ chỉ có một nơi để tới, thanh một mục là thừa.
  if (links.length < 2) return null;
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
