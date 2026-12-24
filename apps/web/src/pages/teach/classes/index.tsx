import type { TeacherClassroomSummary } from "@thayquyt/contracts";
import { Art, Button, Icon } from "@thayquyt/ui";
import { useState } from "react";
import { Link } from "react-router";
import { DeskHead } from "../../../page-head.tsx";
import { classDesk } from "../../../lib/classes.ts";
import { useLoad } from "../../../lib/use-load.ts";
import { LoadView } from "../../../load-view.tsx";
import { NewForm } from "./parts.tsx";

export function TeachClassesPage() {
  const { state, retry } = useLoad(classDesk.list);
  const [creating, setCreating] = useState(false);
  const list = state.status === "ready" ? state.data : null;
  const none = list?.length === 0;
  const open = creating || none;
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
        actions={
          !none && (
            <Button
              variant={open ? "secondary" : "primary"}
              aria-expanded={open}
              onClick={() => setCreating(!creating)}
            >
              {open ? "Để sau" : "Lớp mới"}
            </Button>
          )
        }
      />
      {open && (
        <NewForm
          label="Tên lớp"
          placeholder="Tin 8A, sáng thứ Bảy"
          action="Tạo lớp"
          max={80}
          create={async (name) => `/soan/lop/${(await classDesk.create({ name })).id}`}
        />
      )}
      <LoadView state={state} retry={retry} what="danh sách lớp">
        {(items) => <List items={items} />}
      </LoadView>
    </>
  );
}

function List({ items }: { items: TeacherClassroomSummary[] }) {
  return (
    <ul className="mt-5 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
      {items.map(({ id, name, status, memberCount, teacher }) => (
        <li key={id} className="tq-the" data-cat={status === "archived" || undefined}>
          <div className="tq-dau-lop">
            <div className="min-w-0">
              <h2 className="text-xl wrap-anywhere">
                <Link to={`/soan/lop/${id}`} className="tq-phu-dong">
                  {name}
                </Link>
              </h2>
              {status === "archived" && <span className="tq-nhan mt-1">Đã cất</span>}
            </div>
            <Art name="board" size={64} />
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 p-5">
            <span className="flex items-center gap-2 font-medium">
              <Icon name="people" />
              {memberCount} học sinh
            </span>
            <span className="min-w-0 text-muc-nhat wrap-anywhere">{teacher}</span>
          </div>
        </li>
      ))}
    </ul>
  );
}
