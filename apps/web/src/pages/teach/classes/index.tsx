import type { TeacherClassroomSummary } from "@thayquyt/contracts";
import { Button } from "@thayquyt/ui";
import { useState } from "react";
import { Link } from "react-router";
import { Band } from "../../../band.tsx";
import { classDesk } from "../../../lib/classes.ts";
import { useLoad } from "../../../lib/use-load.ts";
import { LoadView } from "../../../load-view.tsx";
import { WorkshopNav } from "../workshop-nav.tsx";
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
      <Band className="pt-4 pb-10">
        <WorkshopNav />
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-4xl sm:text-5xl">Lớp</h1>
            <p className="mt-3 max-w-prose text-lg">
              {none
                ? "Đặt tên lớp trước. Có lớp rồi thì sẽ có mã để học sinh tự vào."
                : "Chọn một lớp để giao bài, đặt lịch và theo dõi."}
            </p>
          </div>
          {!none && (
            <Button
              variant={open ? "secondary" : "primary"}
              aria-expanded={open}
              onClick={() => setCreating(!creating)}
            >
              {open ? "Để sau" : "Lớp mới"}
            </Button>
          )}
        </div>
        {open && (
          <NewForm
            label="Tên lớp"
            placeholder="Tin 8A, sáng thứ Bảy"
            action="Tạo lớp"
            max={80}
            create={async (name) => `/soan/lop/${(await classDesk.create({ name })).id}`}
          />
        )}
      </Band>
      <LoadView state={state} retry={retry} what="danh sách lớp">
        {(items) => <List items={items} />}
      </LoadView>
    </>
  );
}

function List({ items }: { items: TeacherClassroomSummary[] }) {
  return (
    <ul className="pt-6">
      {items.map(({ id, name, status, memberCount, teacher }) => (
        <li
          key={id}
          className="grid items-center gap-x-6 border-b-3 border-ke py-3 md:grid-cols-[minmax(0,1fr)_14rem_9rem_6rem]"
        >
          <Link
            to={`/soan/lop/${id}`}
            className="inline-flex min-h-11 items-center justify-self-start wrap-anywhere"
          >
            {name}
          </Link>
          <span className="text-muc-nhat wrap-anywhere">{teacher}</span>
          <span>{memberCount} học sinh</span>
          <span className="text-muc-nhat">{status === "archived" && "Đã cất"}</span>
        </li>
      ))}
    </ul>
  );
}
