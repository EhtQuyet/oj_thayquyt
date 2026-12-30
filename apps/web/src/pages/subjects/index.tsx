import { HealthBar, Icon } from "@thayquyt/ui";
import { useEffect } from "react";
import { Link } from "react-router";
import { doneCount, learning, lessonUrl } from "../../lib/learning.ts";
import { useSession } from "../../lib/session.ts";
import {
  isEmpty,
  openSubjects,
  refreshSubjects,
  subjectHome,
  subjectName,
  useSubjects,
} from "../../lib/subjects.ts";
import { useLoad } from "../../lib/use-load.ts";
import { Panel } from "../../panel.tsx";
import { ActionLink, PrimaryLink } from "../../primary-link.tsx";
import { SubjectCover } from "../../subject-cover.tsx";
import { SubjectIcon } from "../../subject-icon.tsx";
import { Homework } from "../learn/homework.tsx";

// Trang chủ có phần mở đầu riêng, không dùng đầu trang chung. soi-bo-qua: h1

/** Trang chủ: chọn môn, rồi vào khu riêng của môn đó. */
export function SubjectsPage() {
  useSubjects();
  useEffect(refreshSubjects, []);
  const session = useSession();
  const user = session.status === "user" ? session.user : null;
  const name = user?.displayName.trim().split(/\s+/).at(-1);
  return (
    <>
      <title>ThayQuyt - Chọn môn học</title>
      <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-5 pt-8 pb-7 lg:pt-12 lg:pb-9">
        <div className="min-w-0">
          <h1 className="text-3xl leading-tight font-bold wrap-anywhere sm:text-4xl">
            {name ? `${name} ơi, hôm nay học môn nào?` : "Em muốn học môn nào?"}
          </h1>
          <p className="mt-2 max-w-prose text-lg text-muc-nhat">
            Mỗi môn có khoá học, bài luyện chấm ngay và tài liệu riêng. Tất cả đều miễn phí.
          </p>
        </div>
        {session.status === "guest" && (
          <div className="flex flex-wrap gap-3">
            <PrimaryLink to="/dang-ky">Tạo tài khoản</PrimaryLink>
            <ActionLink icon="book" to="/khoa-hoc">
              Xem mọi khoá học
            </ActionLink>
          </div>
        )}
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
      {user && (
        <div className="mt-10 grid items-start gap-5 lg:grid-cols-2">
          <Learning />
          <Homework />
        </div>
      )}
    </>
  );
}

const SHOWN = 4;
/** Khoá đang học dở ở mọi môn. Chưa vào khoá nào thì không chiếm chỗ. */
function Learning() {
  const { state } = useLoad(learning.enrollments);
  const list = state.status === "ready" ? state.data.filter((e) => e.nextLessonId !== null) : [];
  if (list.length === 0) return null;
  return (
    <Panel title="Học tiếp">
      <ul>
        {list.slice(0, SHOWN).map((course) => (
          <li key={course.courseId} className="grid gap-2">
            <Link
              to={lessonUrl(course.courseId, course.nextLessonId ?? "")}
              className="tq-phu-dong wrap-anywhere"
            >
              {course.title}
            </Link>
            <HealthBar done={doneCount(course)} total={course.lessons.length} />
            <span className="text-sm text-muc-nhat">
              {subjectName(course.subject)}, xong {doneCount(course)} trên {course.lessons.length}{" "}
              bài
            </span>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
