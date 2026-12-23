import { NavLink } from "react-router";

/** Chuyển giữa hai kệ của xưởng. NavLink tự đánh dấu kệ đang mở. */
export function WorkshopNav() {
  return (
    <nav aria-label="Xưởng" className="mb-6 flex gap-x-6">
      <NavLink end to="/soan" className="tq-muc-loc">
        Khoá học
      </NavLink>
      <NavLink to="/soan/bai-tap" className="tq-muc-loc">
        Bài tập
      </NavLink>
    </nav>
  );
}
