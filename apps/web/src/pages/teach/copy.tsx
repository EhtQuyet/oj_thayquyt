import { Button, Dialog, SelectField } from "@thayquyt/ui";
import { type SubmitEvent, useState } from "react";
import { useLocation, useNavigate } from "react-router";
import { classDesk } from "../../lib/classes.ts";
import { useLoad } from "../../lib/use-load.ts";
import { LoadView } from "../../load-view.tsx";
import { RowButton } from "../../row-actions.tsx";
import { TaskFailure, useTask } from "../../task.tsx";

/** Trang nào vừa được chép ra thì được nhắc bằng `CopyNote`. */
interface Copied {
  /** Số bài không chép được: đã cất, hoặc là bộ trắc nghiệm của người khác. */
  copied: number;
}

/** Chép xong thì mở luôn bản sao. `make` trả về đường dẫn và số mục bản sao có được. */
export function useCopy() {
  const navigate = useNavigate();
  const { busy, failure, run } = useTask();
  return {
    busy,
    failure,
    copy: (make: () => Promise<{ to: string; had: number; has: number }>) =>
      run(async () => {
        const { to, had, has } = await make();
        await navigate(to, { state: { copied: had - has } satisfies Copied });
      }),
  };
}

/** Đứng đầu bản sao vừa tạo, tới khi rời trang. */
export function CopyNote({ children }: { children: string }) {
  const state = useLocation().state as Partial<Copied> | null;
  if (state?.copied === undefined) return null;
  return (
    <p role="status" className="tq-bao mt-4 px-5 py-3">
      {children}
      {state.copied > 0 &&
        ` Có ${state.copied} bài không chép theo vì đã cất hoặc là của người khác.`}
    </p>
  );
}

const KINDS = {
  assignment: {
    path: "/soan/bai-giao",
    text: "Các bài, điểm và luật nộp được chép sang. Hạn nộp thì đặt lại, bài học sinh đã làm không đi theo.",
    make: async (id: string, classroomId: string) => {
      const old = await classDesk.assignment(id);
      const made = await classDesk.copyAssignment(id, classroomId);
      return { id: made.id, had: old?.items.length ?? 0, has: made.items.length };
    },
  },
  exam: {
    path: "/soan/ky-thi",
    text: "Đề, điểm và thời gian làm bài được chép sang. Giờ mở và giờ đóng thì đặt lại, bài học sinh đã làm không đi theo.",
    make: async (id: string, classroomId: string) => {
      const old = await classDesk.exam(id);
      const made = await classDesk.copyExam(id, classroomId);
      return { id: made.id, had: old?.problems.length ?? 0, has: made.problems.length };
    },
  },
};

interface Props {
  kind: keyof typeof KINDS;
  id: string;
  title: string;
  /** Lớp đang có bài này. */
  classroomId: string;
}

/** Nút trên dòng: chọn lớp nhận rồi chép thành bản nháp ở lớp đó. */
export function CopyToClass(props: Props) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <RowButton icon="copy" about={props.title} onClick={() => setOpen(true)}>
        Nhân bản
      </RowButton>
      {open && (
        <Dialog title={`Nhân bản "${props.title}"`} onClose={() => setOpen(false)}>
          <PickClass {...props} />
        </Dialog>
      )}
    </>
  );
}

function PickClass({ kind, id, classroomId }: Props) {
  const { state, retry } = useLoad(classDesk.list);
  const { busy, failure, copy } = useCopy();
  const { path, text, make } = KINDS[kind];
  function onSubmit(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    const to = String(new FormData(e.currentTarget).get("classroomId"));
    void copy(async () => {
      const { id: copyId, ...counts } = await make(id, to);
      return { to: `${path}/${copyId}?muc=noi-dung`, ...counts };
    });
  }
  return (
    <LoadView state={state} retry={retry} what="các lớp">
      {(all) => {
        const rooms = all.filter((c) => c.status === "active");
        if (rooms.length === 0) return <p>Bạn chưa có lớp nào đang mở để chép sang.</p>;
        return (
          <form className="grid gap-5" onSubmit={onSubmit}>
            <p>{text}</p>
            <SelectField
              name="classroomId"
              label="Chép sang lớp"
              defaultValue={(rooms.find((c) => c.id !== classroomId) ?? rooms[0])?.id}
            >
              {rooms.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                  {c.id === classroomId && " (lớp này)"}
                </option>
              ))}
            </SelectField>
            <TaskFailure failure={failure} />
            <div>
              <Button type="submit" disabled={busy}>
                {busy ? "Đang chép" : "Nhân bản"}
              </Button>
            </div>
          </form>
        );
      }}
    </LoadView>
  );
}
