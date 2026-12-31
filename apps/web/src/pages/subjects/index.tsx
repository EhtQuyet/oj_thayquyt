import { Art, Icon } from "@thayquyt/ui";
import { useEffect, useState } from "react";
import { Link } from "react-router";
import { useSession } from "../../lib/session.ts";
import {
  isEmpty,
  openSubjects,
  refreshSubjects,
  subjectHome,
  useSubjects,
} from "../../lib/subjects.ts";
import { ActionLink, PrimaryLink } from "../../primary-link.tsx";
import { SubjectCover } from "../../subject-cover.tsx";
import { GamePortal } from "../game/portal.tsx";
import { SubjectIcon } from "../../subject-icon.tsx";

// Trang chủ có phần mở đầu riêng, không dùng đầu trang chung. soi-bo-qua: h1

const greetingAt = (hour: number) =>
  hour < 11
    ? "Chào buổi sáng"
    : hour < 13
      ? "Chào buổi trưa"
      : hour < 18
        ? "Chào buổi chiều"
        : "Chào buổi tối";

/** Trang chủ: chọn môn, rồi vào khu riêng của môn đó. */
export function SubjectsPage() {
  useSubjects();
  useEffect(refreshSubjects, []);
  const session = useSession();
  const user = session.status === "user" ? session.user : null;
  const [greeting] = useState(() => greetingAt(new Date().getHours()));
  const name = user?.displayName.trim().split(/\s+/).at(-1);
  return (
    <>
      <title>ThayQuyt - Chọn môn học</title>
      <div className="tq-mo-dau">
        <div className="tq-khung-chon">
          <div>
            <p>{name ? `${greeting}, ${name}!` : "Chào mừng em tới ThayQuyt!"}</p>
            <h1>{name ? "Hôm nay học môn nào?" : "Em muốn học môn nào?"}</h1>
            <p>Mỗi môn có khoá học, bài luyện chấm ngay và tài liệu riêng. Tất cả đều miễn phí.</p>
            {session.status === "guest" && (
              <div className="mt-5 flex flex-wrap gap-3">
                <PrimaryLink to="/dang-ky">Tạo tài khoản</PrimaryLink>
                <ActionLink icon="book" to="/khoa-hoc">
                  Xem mọi khoá học
                </ActionLink>
              </div>
            )}
          </div>
          <div aria-hidden="true">
            <Art name="bot" size={192} />
          </div>
        </div>
        <GamePortal />
      </div>
      <ul className="tq-cac-mon">
        {openSubjects().map((info) => (
          <li key={info.subject} className="tq-the-mon" data-mau={info.color}>
            <SubjectCover info={info} />
            <div>
              <SubjectIcon name={info.icon} />
              <div className="min-w-0 flex-1">
                <h2>
                  <Link to={subjectHome(info.subject)} className="tq-phu-dong">
                    {info.name}
                  </Link>
                </h2>
                {isEmpty(info) && <p>Sắp có bài</p>}
              </div>
              <span aria-hidden="true">
                <Icon name="right" />
              </span>
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
