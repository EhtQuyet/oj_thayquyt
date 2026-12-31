import type { TeacherClassroomSummary } from "@thayquyt/contracts";
import { FirstOne } from "../first-one.tsx";
import { ActionIcon, Art } from "@thayquyt/ui";
import { useTeachingSubject } from "../../../lib/here.ts";
import { subjectLine, subjectName } from "../../../lib/subjects.ts";
import { Link } from "react-router";
import { CreateButton } from "../../../create-button.tsx";
import { DeskHead } from "../../../page-head.tsx";
import { classDesk } from "../../../lib/classes.ts";
import { useLoad } from "../../../lib/use-load.ts";
import { LoadView } from "../../../load-view.tsx";
import { NewForm } from "./parts.tsx";

export function TeachClassesPage() {
  const { state, retry } = useLoad(classDesk.list);
  const list = state.status === "ready" ? state.data : null;
  const none = list?.length === 0;
  const form = (
    <NewForm
      label="Tên lớp"
      placeholder="Toán 9A, sáng thứ Bảy"
      action="Tạo lớp"
      max={80}
      withSubject
      create={async (name, subject) =>
        `/soan/lop/${(await classDesk.create({ name, subject })).id}`
      }
    />
  );
  return (
    <>
      <title>Lớp - ThayQuyt</title>
      <DeskHead
        title="Lớp"
        lead={
          none
            ? "Đặt tên lớp trước. Có lớp rồi thì sẽ có mã để học sinh tự vào."
            : "Chọn một lớp để giao bài, đặt lịch và theo dõi."
        }
        actions={!none && <CreateButton label="Lớp mới">{() => form}</CreateButton>}
      />
      {none && (
        <FirstOne
          art="board"
          steps={["Đặt tên lớp", "Gửi mã lớp cho học sinh", "Giao bài và theo dõi"]}
        >
          {form}
        </FirstOne>
      )}
      <LoadView state={state} retry={retry} what="danh sách lớp">
        {(items) => <List items={items} />}
      </LoadView>
    </>
  );
}

function List({ items: all }: { items: TeacherClassroomSummary[] }) {
  const teaching = useTeachingSubject();
  const items = teaching ? all.filter((c) => c.subject === teaching) : all;
  if (teaching && all.length > 0 && items.length === 0) {
    return <p className="mt-5">Chưa có lớp {subjectName(teaching)} nào.</p>;
  }
  return (
    <ul className="mt-4 grid gap-5 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
      {items.map(({ id, name, subject, grade, status, memberCount, teacher }) => (
        <li key={id} className="tq-the" data-cat={status === "archived" || undefined}>
          <div className="tq-dau-lop">
            <div className="min-w-0">
              <h2 className="text-xl wrap-anywhere">
                <Link to={`/soan/lop/${id}`} className="tq-phu-dong">
                  {name}
                </Link>
              </h2>
              <p className="text-sm">{subjectLine({ subject, grade })}</p>
              {status === "archived" && <span className="tq-nhan mt-1">Đã cất</span>}
            </div>
            <Art name="board" size={64} />
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 p-5">
            <span className="flex items-center gap-2 font-medium">
              <ActionIcon name="people" />
              {memberCount} học sinh
            </span>
            <span className="min-w-0 text-muc-nhat wrap-anywhere">{teacher}</span>
          </div>
        </li>
      ))}
    </ul>
  );
}
