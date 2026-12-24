import { NavLink } from "react-router";

export function AchievementNav() {
  return (
    <nav aria-label="Thành tích" className="mt-5 -mb-2 flex flex-wrap gap-1.5">
      <NavLink end to="/thanh-tich" className="tq-muc-loc">
        Của em
      </NavLink>
      <NavLink to="/thanh-tich/bang-xep-hang" className="tq-muc-loc">
        Bảng xếp hạng
      </NavLink>
    </nav>
  );
}
