import { NavLink } from "react-router";

export function AchievementNav() {
  return (
    <nav aria-label="Thành tích" className="mb-6 flex flex-wrap gap-x-6">
      <NavLink end to="/thanh-tich" className="tq-muc-loc">
        Của em
      </NavLink>
      <NavLink to="/thanh-tich/bang-xep-hang" className="tq-muc-loc">
        Bảng xếp hạng
      </NavLink>
    </nav>
  );
}
