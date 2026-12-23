import {
  type AssignmentAction,
  type ItemType,
  LIBRARY_TYPES,
  type LibraryType,
  MAX_ITEMS,
  type SaveAssignmentBody,
  saveAssignmentBodySchema,
  type TeacherAssignment,
  type TeacherItem,
  type Work,
} from "@thayquyt/contracts";
import { Button, Chips, IconButton, TextAreaField, TextField, useConfirm } from "@thayquyt/ui";
import { useCallback, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router";
import { Band } from "../../../band.tsx";
import { Lamp } from "../../../lamp.tsx";
import { ITEM_TYPES, num } from "../../../lib/class-labels.ts";
import { classDesk } from "../../../lib/classes.ts";
import { useLoad } from "../../../lib/use-load.ts";
import { LoadView } from "../../../load-view.tsx";
import { NotHere } from "../../../not-here.tsx";
import { TaskFailure, useTask } from "../../../task.tsx";
import { dueText } from "../../classes/parts.tsx";
import { type Errors, Part, removeAt, replaceAt, useEditor } from "../use-editor.tsx";
import { LibraryPicker } from "./library.tsx";
import { MomentField, useSection } from "./parts.tsx";
import { WorkPanel } from "./work-panel.tsx";

export function TeachAssignmentPage() {
  const { id = "" } = useParams();
  const load = useCallback(() => classDesk.assignment(id), [id]);
  const { state, retry } = useLoad(load);
  return (
    <LoadView page state={state} retry={retry} what="bài giao">
      {(assignment) =>
        assignment ? (
          <View key={assignment.id} initial={assignment} />
        ) : (
          <NotHere title="Không có bài giao này">
            Có thể đây là bài của giáo viên khác. <Link to="/soan/lop">Về danh sách lớp</Link>
          </NotHere>
        )
      }
    </LoadView>
  );
}

const SECTIONS = { "theo-doi": "Theo dõi", "noi-dung": "Nội dung" };

/** Mục đang soạn: mục mới chưa có mã, và giữ thêm tên để hiện. */
type DraftItem = SaveAssignmentBody["items"][number] & Partial<Pick<TeacherItem, "title" | "used">>;
type Draft = Omit<SaveAssignmentBody, "items"> & { items: DraftItem[] };

function View({ initial }: { initial: TeacherAssignment }) {
  const editor = useEditor<TeacherAssignment, Draft, typeof saveAssignmentBodySchema>({
    initial,
    schema: saveAssignmentBodySchema,
    send: (content) => classDesk.saveAssignment(initial.id, content),
  });
  const { item: assignment, setItem } = editor;
  const { here, tabs } = useSection(SECTIONS, initial.status === "draft" ? "noi-dung" : "theo-doi");
  const { classroom, status } = assignment;
  return (
    <>
      <title>{`${assignment.title} - ThayQuyt`}</title>
      {editor.leaveDialog}
      <Band className="pt-4 pb-6">
        <Link to={`/soan/lop/${classroom.id}`} className="inline-flex min-h-11 items-center">
          {classroom.name}
        </Link>
        <h1 className="text-4xl wrap-anywhere sm:text-5xl">{assignment.title}</h1>
        <p className="mt-2 text-lg">
          {dueText(assignment.dueAt)}. {assignment.itemCount} mục, {assignment.points} điểm.
        </p>
        <Publish assignment={assignment} unsaved={editor.unsaved} onChange={setItem} />
      </Band>
      {tabs}
      {here === "theo-doi" ? (
        <Track assignment={assignment} onChange={setItem} />
      ) : (
        <form {...editor.formProps} className="max-w-4xl pt-4">
          {status === "archived" ? (
            <p className="text-lg">Bài đã cất. Giao lại rồi mới sửa được.</p>
          ) : (
            editor.saveBar
          )}
          <fieldset disabled={status === "archived"} className="grid min-w-0 gap-10 pt-6">
            <Rules content={editor.content} errors={editor.errors} edit={editor.edit} />
            <Items content={editor.content} errors={editor.errors} edit={editor.edit} />
          </fieldset>
        </form>
      )}
    </>
  );
}

function Publish({
  assignment,
  unsaved,
  onChange,
}: {
  assignment: TeacherAssignment;
  unsaved: boolean;
  onChange: (assignment: TeacherAssignment) => void;
}) {
  const { id, status, title, itemCount, members } = assignment;
  const { busy, failure, run } = useTask();
  const [ask, dialog] = useConfirm();
  const move = (action: AssignmentAction) =>
    run(async () => onChange(await classDesk.moveAssignment(id, action)));
  async function archive() {
    const yes = await ask({
      title: `Cất bài "${title}"?`,
      text: "Học sinh không thấy và không nộp được nữa. Bài đã nộp vẫn còn, giao lại được.",
      action: "Cất đi",
    });
    if (yes) await move("archive");
  }
  const lamp = {
    draft: { den: undefined, text: "Đang soạn, học sinh chưa thấy" },
    published: { den: "xanh" as const, text: "Đang giao" },
    archived: { den: undefined, text: "Đã cất" },
  }[status];
  const note =
    status === "published"
      ? ""
      : unsaved
        ? "Lưu bài trước rồi mới giao được."
        : itemCount === 0
          ? "Thêm ít nhất một mục rồi mới giao được."
          : status === "draft"
            ? `Giao xong thì ${members.length} học sinh nhận thông báo.`
            : "";
  return (
    <div className="mt-4">
      {dialog}
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <Lamp den={lamp.den}>{lamp.text}</Lamp>
        {status === "published" ? (
          <Button variant="secondary" disabled={busy} onClick={() => void archive()}>
            Cất đi
          </Button>
        ) : (
          <Button
            disabled={busy || unsaved || itemCount === 0}
            onClick={() => void move("publish")}
          >
            {status === "draft" ? "Giao cho lớp" : "Giao lại"}
          </Button>
        )}
        {note && <p className="min-w-0 flex-1 basis-60">{note}</p>}
      </div>
      <TaskFailure failure={failure} />
    </div>
  );
}

// ---- Theo dõi ----

function Track({
  assignment,
  onChange,
}: {
  assignment: TeacherAssignment;
  onChange: (assignment: TeacherAssignment) => void;
}) {
  const { items, members, cells, id } = assignment;
  const [params, setParams] = useSearchParams();
  const itemId = params.get("bai");
  const userId = params.get("em");
  const open = (item: string | null, user: string | null) => {
    const next = new URLSearchParams(params);
    if (item && user) {
      next.set("bai", item);
      next.set("em", user);
    } else {
      next.delete("bai");
      next.delete("em");
    }
    setParams(next, { replace: true, preventScrollReset: true });
  };
  const cellOf = (item: string, user: string) =>
    cells.find((c) => c.itemId === item && c.userId === user);
  if (items.length === 0) return <p className="pt-8">Bài này chưa có mục nào.</p>;
  if (members.length === 0) {
    return (
      <p className="pt-8">
        Lớp chưa có học sinh.{" "}
        <Link to={`/soan/lop/${assignment.classroom.id}?muc=lop`}>Lấy mã lớp</Link>
      </p>
    );
  }
  const waiting = cells.filter((c) => c.state === "waiting");
  const next = waiting.find((c) => c.itemId !== itemId || c.userId !== userId);
  const seeing = itemId !== null && userId !== null;
  return (
    <div
      className={`grid items-start gap-x-10 gap-y-8 pt-8 ${seeing ? "lg:grid-cols-[minmax(0,1fr)_29rem]" : ""}`}
    >
      <section aria-labelledby="bang-diem" className="min-w-0">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
          <h2 id="bang-diem" className="text-2xl">
            {waiting.length > 0 ? `${waiting.length} bài chờ chấm` : "Bài của từng em"}
          </h2>
          {next && !seeing && (
            <Button onClick={() => open(next.itemId, next.userId)}>Chấm bài đầu tiên</Button>
          )}
        </div>
        <div className="tq-bang" tabIndex={0} role="region" aria-labelledby="bang-diem">
          <table className="min-w-full">
            <thead>
              <tr>
                <th scope="col">Học sinh</th>
                {items.map((item, i) => (
                  <th key={item.id} scope="col" className="min-w-40 max-w-60 wrap-anywhere">
                    <span className="line-clamp-3" title={item.title}>
                      {i + 1}. {item.title}
                    </span>
                    <span className="block text-sm text-muc-nhat">
                      {ITEM_TYPES[item.type]}, {item.points} điểm
                    </span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {members.map((m) => (
                <tr key={m.id}>
                  <th
                    scope="row"
                    className="max-w-40 min-w-32 wrap-anywhere sm:max-w-56 sm:min-w-44"
                  >
                    {m.displayName}
                  </th>
                  {items.map((item) => (
                    <td key={item.id} className="tq-o-bam">
                      <button
                        type="button"
                        aria-pressed={item.id === itemId && m.id === userId}
                        aria-label={`${m.displayName}, mục ${item.title}`}
                        onClick={() => open(item.id, m.id)}
                      >
                        <CellText cell={cellOf(item.id, m.id)} points={item.points} />
                      </button>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-sm text-muc-nhat">Bấm vào ô để mở bài của em đó.</p>
      </section>
      {seeing && (
        <WorkPanel
          key={`${itemId}:${userId}`}
          itemId={itemId}
          userId={userId}
          onClose={() => open(null, null)}
          onNext={next ? () => open(next.itemId, next.userId) : null}
          onGraded={() => {
            // Bảng cũ vẫn dùng được nếu chưa tải lại được.
            classDesk.assignment(id).then(
              (fresh) => fresh && onChange(fresh),
              () => undefined,
            );
          }}
        />
      )}
    </div>
  );
}

const CELL: Record<Work["state"], string> = {
  none: "Chưa nộp",
  doing: "Đang làm",
  judging: "Đang chấm",
  waiting: "Chờ chấm",
  done: "Đã nộp",
};
function CellText({ cell, points }: { cell: Work | undefined; points: number }) {
  const { state, score, late } = cell ?? { state: "none" as const, score: null, late: false };
  if (state === "none" && score === null) {
    return <span className="text-muc-nhat">{CELL.none}</span>;
  }
  const earned = score === null ? null : `${num(score)}/${points}`;
  const settled = state === "done" || state === "none";
  return (
    <Lamp den={!settled ? "vang" : score === 0 ? "do" : "xanh"}>
      {settled ? (earned ?? CELL[state]) : CELL[state]}
      {!settled && earned && ` (đang có ${earned})`}
      {late && ", trễ"}
    </Lamp>
  );
}

// ---- Nội dung ----

interface EditProps {
  content: Draft;
  errors: Errors;
  edit: (change: Partial<Draft>) => void;
}

function Rules({ content, errors, edit }: EditProps) {
  const { latePolicy, scoringPolicy, maxAttempts } = content;
  return (
    <Part title="Bài giao">
      <TextField
        name="title"
        label="Tên bài giao"
        maxLength={120}
        value={content.title}
        onChange={(e) => edit({ title: e.target.value })}
        error={errors.title}
      />
      <TextAreaField
        name="instructions"
        label="Lời dặn"
        hint="Hiện ở đầu trang bài giao. Có thể bỏ trống."
        rows={2}
        maxLength={3000}
        className="tq-tu-gian"
        value={content.instructions}
        onChange={(e) => edit({ instructions: e.target.value })}
        error={errors.instructions}
      />
      <div className="grid gap-5 sm:grid-cols-2">
        <MomentField
          name="opensAt"
          label="Mở lúc"
          hint="Bỏ trống thì mở ngay khi giao."
          value={content.opensAt}
          onChange={(opensAt) => edit({ opensAt })}
          error={errors.opensAt}
        />
        <MomentField
          name="dueAt"
          label="Hạn nộp"
          hint="Giờ Việt Nam. Bỏ trống thì không có hạn."
          value={content.dueAt}
          onChange={(dueAt) => edit({ dueAt })}
          error={errors.dueAt}
        />
      </div>
      <Chips
        name="latePolicy"
        legend="Khi quá hạn"
        options={[
          { value: "accept", label: "Vẫn nhận, ghi là trễ" },
          { value: "block", label: "Không nhận nữa" },
        ]}
        value={latePolicy}
        onChange={(v) => edit({ latePolicy: v as Draft["latePolicy"] })}
      />
      <Chips
        name="scoringPolicy"
        legend="Nộp nhiều lần thì lấy điểm"
        options={[
          { value: "best", label: "Lần cao nhất" },
          { value: "last", label: "Lần cuối" },
        ]}
        value={scoringPolicy}
        onChange={(v) => edit({ scoringPolicy: v as Draft["scoringPolicy"] })}
      />
      <div className="max-w-xs">
        <TextField
          name="maxAttempts"
          label="Số lần nộp mỗi mục"
          hint="Bỏ trống thì nộp bao nhiêu lần cũng được."
          inputMode="numeric"
          value={maxAttempts === null ? "" : String(maxAttempts)}
          onChange={(e) => edit({ maxAttempts: e.target.value.trim() || null })}
          error={errors.maxAttempts}
        />
      </div>
    </Part>
  );
}

const PICK_LABELS: Record<LibraryType, { label: string; empty: string }> = {
  problem: { label: "Tìm bài code", empty: "Không có bài code nào khớp mà chưa thêm." },
  scratch: { label: "Tìm dự án Scratch", empty: "Không có dự án nào khớp mà chưa thêm." },
  quiz: {
    label: "Tìm bộ trắc nghiệm của bạn",
    empty: "Không có bộ nào khớp. Bộ câu hỏi cần có ít nhất một câu.",
  },
};
const isPick = (type: ItemType | null): type is LibraryType =>
  LIBRARY_TYPES.some((t) => t === type);

function Items({ content: { items }, errors, edit }: EditProps) {
  const [picking, setPicking] = useState<LibraryType | null>(null);
  const move = (from: number, to: number) => {
    const next = [...items];
    next.splice(to, 0, ...next.splice(from, 1));
    edit({ items: next });
  };
  const add = (item: DraftItem) => edit({ items: [...items, item] });
  function choose(type: ItemType) {
    if (isPick(type)) return setPicking(picking === type ? null : type);
    setPicking(null);
    add({ type, refId: null, prompt: "", points: 10 });
  }
  return (
    <Part title="Các mục" note="Học sinh làm theo thứ tự này, nhưng mở mục nào trước cũng được.">
      {errors.items && <p className="text-but-do">{errors.items}</p>}
      <ol className={items.length > 0 ? "border-t-3 border-ke" : ""}>
        {items.map((item, i) => {
          const written = !isPick(item.type);
          const name = item.title || `mục ${i + 1}`;
          return (
            <li key={item.id ?? `moi-${i}`} className="border-b-3 border-ke py-4">
              <div className="flex items-start justify-between gap-3">
                <h3 className="min-w-0 pt-2 text-xl wrap-anywhere">
                  {i + 1}. {written ? ITEM_TYPES[item.type] : item.title}
                  {!written && (
                    <span className="block text-base text-muc-nhat">{ITEM_TYPES[item.type]}</span>
                  )}
                </h3>
                <div className="flex shrink-0">
                  <IconButton
                    icon="up"
                    label={`Đưa ${name} lên`}
                    disabled={i === 0}
                    onClick={() => move(i, i - 1)}
                  />
                  <IconButton
                    icon="down"
                    label={`Đưa ${name} xuống`}
                    disabled={i === items.length - 1}
                    onClick={() => move(i, i + 1)}
                  />
                  <IconButton
                    icon="trash"
                    label={item.used ? "Có học sinh đã làm nên không bỏ được" : `Bỏ ${name}`}
                    disabled={item.used}
                    onClick={() => edit({ items: removeAt(items, i) })}
                  />
                </div>
              </div>
              <div className="mt-2 grid gap-4 sm:grid-cols-[minmax(0,1fr)_6rem]">
                <TextAreaField
                  name={`items.${i}.prompt`}
                  label={written ? "Học sinh cần làm gì" : "Dặn thêm cho mục này"}
                  rows={written ? 3 : 1}
                  maxLength={3000}
                  className="tq-tu-gian"
                  value={item.prompt}
                  onChange={(e) => edit({ items: replaceAt(items, i, { prompt: e.target.value }) })}
                  error={errors[`items.${i}.prompt`]}
                />
                <TextField
                  name={`items.${i}.points`}
                  label="Điểm"
                  inputMode="numeric"
                  value={String(item.points)}
                  onChange={(e) => edit({ items: replaceAt(items, i, { points: e.target.value }) })}
                  error={errors[`items.${i}.points`]}
                />
              </div>
            </li>
          );
        })}
      </ol>
      {items.length < MAX_ITEMS && (
        <div className="grid gap-5">
          <div>
            <p className="mb-2">Thêm mục</p>
            <div className="flex flex-wrap gap-3">
              {(Object.keys(ITEM_TYPES) as ItemType[]).map((type) => (
                <Button
                  key={type}
                  variant="secondary"
                  aria-expanded={isPick(type) ? picking === type : undefined}
                  onClick={() => choose(type)}
                >
                  {ITEM_TYPES[type]}
                </Button>
              ))}
            </div>
          </div>
          {picking && (
            <LibraryPicker
              key={picking}
              type={picking}
              {...PICK_LABELS[picking]}
              taken={items.flatMap((i) => (i.type === picking && i.refId ? [i.refId] : []))}
              onPick={({ id: refId, title }) =>
                add({ type: picking, refId, title, prompt: "", points: 10 })
              }
            />
          )}
        </div>
      )}
    </Part>
  );
}
