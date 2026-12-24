import {
  fromLocalTime,
  LIBRARY_TYPES,
  type LibraryType,
  MAX_ITEMS,
  saveAssignmentBodySchema,
  type TeacherClassroom,
  toLocalTime,
} from "@thayquyt/contracts";
import { Button, Chips, IconButton, TextField } from "@thayquyt/ui";
import { useRef, useState } from "react";
import { useNavigate } from "react-router";
import { fieldErrors } from "../../../lib/api.ts";
import { ITEM_TYPES } from "../../../lib/class-labels.ts";
import { classDesk } from "../../../lib/classes.ts";
import { TaskFailure, useTask } from "../../../task.tsx";
import { removeAt, replaceAt } from "../use-editor.tsx";
import { LibraryPicker, PICK_LABELS } from "./library.tsx";
import { MomentField } from "./parts.tsx";

interface Pick {
  type: LibraryType;
  refId: string;
  title: string;
  points: string;
}
const SOON = [
  { days: 3, label: "3 ngày" },
  { days: 7, label: "1 tuần" },
  { days: 14, label: "2 tuần" },
];
/** Cuối ngày thứ `days` kể từ hôm nay, giờ Việt Nam. */
const endOfDay = (days: number) =>
  fromLocalTime(
    `${toLocalTime(new Date(Date.now() + days * 86_400_000).toISOString()).slice(0, 10)}T23:59`,
  );

/** Giao nhanh ngay trong trang lớp: tên, hạn, chọn bài có sẵn rồi giao. Cần luật riêng thì mở trang soạn. */
export function GiveForm({
  room,
  onGiven,
}: {
  room: TeacherClassroom;
  onGiven: (room: TeacherClassroom, title: string) => void;
}) {
  const navigate = useNavigate();
  const [title, setTitle] = useState("");
  const [dueAt, setDueAt] = useState<string | null>(() => endOfDay(7));
  const [type, setType] = useState<LibraryType>("problem");
  const [items, setItems] = useState<Pick[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const { busy, failure, run } = useTask();
  /** Bài giao đã tạo ở lần bấm trước mà bước sau hỏng; thử lại thì dùng tiếp, không tạo bài thứ hai. */
  const made = useRef<string | null>(null);

  async function send(now: boolean) {
    const parsed = saveAssignmentBodySchema.safeParse({
      title,
      instructions: "",
      opensAt: null,
      dueAt,
      latePolicy: "accept",
      maxAttempts: null,
      scoringPolicy: "best",
      items: items.map(({ type: kind, refId, points }) => ({
        type: kind,
        refId,
        points,
        prompt: "",
      })),
    });
    const next = parsed.success
      ? {}
      : fieldErrors(
          parsed.error.issues.map((i) => ({ path: i.path.join("."), message: i.message })),
        );
    if (now && items.length === 0) next.items = "Chọn ít nhất một bài để giao.";
    setErrors(next);
    if (!parsed.success || Object.keys(next).length > 0) return;
    await run(async () => {
      made.current ??= (await classDesk.createAssignment(room.id, parsed.data.title)).id;
      await classDesk.saveAssignment(made.current, parsed.data);
      if (!now) return navigate(`/soan/bai-giao/${made.current}`);
      await classDesk.moveAssignment(made.current, "publish");
      const fresh = await classDesk.get(room.id);
      if (fresh) onGiven(fresh, parsed.data.title);
    });
  }

  return (
    <form
      noValidate
      aria-label="Giao bài mới"
      className="tq-khung mt-4 mb-6 grid items-start gap-x-8 gap-y-6 p-5 lg:grid-cols-2"
      onSubmit={(e) => {
        e.preventDefault();
        void send(true);
      }}
    >
      <div className="grid min-w-0 gap-5">
        <TextField
          name="title"
          label="Tên bài giao"
          placeholder="Tuần 3: vòng lặp for"
          maxLength={120}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          error={errors.title}
        />
        <div>
          <MomentField
            name="dueAt"
            label="Hạn nộp"
            hint="Nộp sau hạn vẫn nhận và ghi là trễ."
            value={dueAt}
            onChange={setDueAt}
            error={errors.dueAt}
          />
          <div className="mt-2 flex flex-wrap gap-2">
            {SOON.map(({ days, label }) => (
              <button
                key={days}
                type="button"
                className="tq-chip"
                aria-current={dueAt === endOfDay(days) || undefined}
                onClick={() => setDueAt(endOfDay(days))}
              >
                {label}
              </button>
            ))}
            <button
              type="button"
              className="tq-chip"
              aria-current={dueAt === null || undefined}
              onClick={() => setDueAt(null)}
            >
              Không hạn
            </button>
          </div>
        </div>
        <div>
          <p className="mb-2">Bài sẽ giao ({items.length})</p>
          {items.length === 0 ? (
            <p className="rounded-md border border-dashed border-vien p-4 text-muc-nhat">
              Chưa chọn bài nào. Tìm trong kho rồi bấm Thêm.
            </p>
          ) : (
            <ol className="tq-ds">
              {items.map((item, i) => (
                <li
                  key={item.refId}
                  className="grid grid-cols-[minmax(0,1fr)_5rem_auto] items-center gap-3"
                >
                  <div className="min-w-0">
                    <p className="font-medium wrap-anywhere">{item.title}</p>
                    <p className="text-sm text-muc-nhat">{ITEM_TYPES[item.type]}</p>
                  </div>
                  <TextField
                    name={`items.${i}.points`}
                    label={`Điểm của ${item.title}`}
                    hideLabel
                    inputMode="numeric"
                    value={item.points}
                    onChange={(e) => setItems(replaceAt(items, i, { points: e.target.value }))}
                    error={errors[`items.${i}.points`]}
                  />
                  <IconButton
                    icon="trash"
                    label={`Bỏ ${item.title}`}
                    onClick={() => setItems(removeAt(items, i))}
                  />
                </li>
              ))}
            </ol>
          )}
          {errors.items && <p className="mt-2 text-but-do">{errors.items}</p>}
        </div>
      </div>
      <div className="grid min-w-0 gap-5">
        <Chips
          name="loai"
          legend="Chọn từ kho"
          options={LIBRARY_TYPES.map((value) => ({ value, label: ITEM_TYPES[value] }))}
          value={type}
          onChange={(v) => setType(v as LibraryType)}
        />
        {items.length < MAX_ITEMS && (
          <LibraryPicker
            key={type}
            type={type}
            {...PICK_LABELS[type]}
            taken={items.map((i) => i.refId)}
            onPick={({ id, title: name }) => {
              setItems([...items, { type, refId: id, title: name, points: "10" }]);
              // Chưa đặt tên thì lấy tên bài đầu tiên.
              if (title.trim() === "") setTitle(name);
            }}
          />
        )}
      </div>
      <div className="flex flex-wrap items-center gap-3 border-t border-ke pt-5 lg:col-span-2">
        <Button type="submit" disabled={busy}>
          {busy ? "Đang giao" : `Giao cho ${room.members.length} em`}
        </Button>
        <Button variant="secondary" disabled={busy} onClick={() => void send(false)}>
          Lưu nháp, soạn kỹ hơn
        </Button>
        <p className="min-w-0 flex-1 basis-60 text-sm text-muc-nhat">
          Muốn hẹn giờ mở, giới hạn số lần nộp hay thêm câu hỏi viết thì soạn kỹ hơn.
        </p>
        <TaskFailure failure={failure} />
      </div>
    </form>
  );
}
