import {
  CODING_SUBJECT,
  createSubjectInputSchema,
  saveSubjectBodySchema,
  SUBJECT_COLORS,
  SUBJECT_ICONS,
  type SubjectColor,
  type SubjectIcon as IconOf,
  type SubjectInfo,
} from "@thayquyt/contracts";
import { Button, Dialog, Icon, TextField, useConfirm } from "@thayquyt/ui";
import { type ReactNode, useEffect, useState } from "react";
import { CreateButton } from "../../create-button.tsx";
import { ImagePick } from "../../image-pick.tsx";
import { withoutMarks } from "../../lib/find.ts";
import { subjectDesk } from "../../lib/library.ts";
import {
  countText,
  isEmpty,
  loadSubjects,
  setSubjects,
  subjectHome,
  useSubjects,
} from "../../lib/subjects.ts";
import { useSubmit } from "../../lib/use-submit.ts";
import { ListFrame } from "../../list-frame.tsx";
import { DeskHead } from "../../page-head.tsx";
import { RowActions, RowButton, RowLink } from "../../row-actions.tsx";
import { SubjectCover } from "../../subject-cover.tsx";
import { SubjectIcon } from "../../subject-icon.tsx";
import { TaskFailure, useTask } from "../../task.tsx";
import { FormFailure } from "../account/parts.tsx";

const COLOR_NAMES: Record<SubjectColor, string> = {
  blue: "Xanh dương",
  indigo: "Chàm",
  cyan: "Xanh ngọc",
  pink: "Hồng",
  green: "Xanh lá",
  amber: "Cam đất",
  red: "Đỏ",
  violet: "Tím",
  slate: "Xám",
};
const ICON_NAMES: Record<IconOf, string> = {
  code: "Máy tính",
  sigma: "Thước và máy tính tay",
  atom: "Nam châm và nguyên tử",
  flask: "Bình thí nghiệm",
  leaf: "Lá cây",
  globe: "Địa cầu",
  drum: "Trống đồng",
  pen: "Bút",
  chat: "Tiếng Anh",
  people: "Cán cân và trái tim",
  tools: "Robot",
  book: "Sách",
  image: "Tranh",
};

/** "Âm nhạc" thành "am-nhac". */
const slugOf = (name: string) =>
  withoutMarks(name)
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^[^a-z]+|-+$/g, "")
    .slice(0, 40)
    .replace(/-+$/, "");

/** Quản trị thêm môn, đặt ảnh, đổi thứ tự. Lưu xong là trang chọn môn đổi theo ngay. */
export function SubjectDeskPage() {
  const subjects = useSubjects();
  useEffect(() => void loadSubjects(), []);
  const { busy, failure, run } = useTask();
  const [editing, setEditing] = useState<SubjectInfo | null>(null);
  const [ask, question] = useConfirm();
  const list = subjects.status === "ready" ? subjects.data : [];

  const move = (from: number, to: number) => {
    const codes = list.map((s) => s.subject);
    codes.splice(to, 0, ...codes.splice(from, 1));
    void run(async () => setSubjects(await subjectDesk.order(codes)));
  };
  const toggle = (info: SubjectInfo) => {
    const body = saveSubjectBodySchema.parse({ ...info, open: !info.open });
    void run(async () => setSubjects(await subjectDesk.save(info.subject, body)));
  };
  const remove = async ({ subject, name }: SubjectInfo) => {
    const yes = await ask({
      title: `Xoá môn ${name}?`,
      text: "Môn này chưa có lớp hay bài nào. Xoá rồi thì phải thêm lại từ đầu.",
      action: "Xoá môn",
    });
    if (yes) await run(async () => setSubjects(await subjectDesk.remove(subject)));
  };
  return (
    <>
      <title>Môn học - ThayQuyt</title>
      <DeskHead
        icon="books"
        title="Môn học"
        lead="Các thẻ ở trang chọn môn, theo đúng thứ tự dưới đây. Mỗi môn có khu riêng của mình."
        actions={
          <CreateButton label="Thêm môn" wide>
            {(close) => <SubjectForm onDone={close} />}
          </CreateButton>
        }
      />
      <TaskFailure failure={failure} />
      <ListFrame title="Mọi môn" count={list.length}>
        <ul className="tq-ds">
          {list.map((info, i) => {
            const { subject, name, open } = info;
            return (
              <li
                key={subject}
                className="grid items-center gap-x-5 gap-y-3 md:grid-cols-[8rem_minmax(0,1fr)_9rem_21.25rem]"
              >
                <div className="tq-bia-nho">
                  <SubjectCover info={info} />
                </div>
                <div className="flex min-w-0 items-center gap-3" data-mau={info.color}>
                  <SubjectIcon name={info.icon} size={44} />
                  <div className="min-w-0">
                    <h3 className="text-lg wrap-anywhere">{name}</h3>
                    <p className="text-sm text-muc-nhat wrap-anywhere">
                      {subjectHome(subject)} · {countText(info)}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={open}
                  aria-label={`Mở môn ${name}`}
                  title={subject === CODING_SUBJECT ? "Môn có máy chấm luôn mở" : undefined}
                  disabled={busy || subject === CODING_SUBJECT}
                  className="tq-gat"
                  onClick={() => toggle(info)}
                >
                  <span aria-hidden="true" />
                  {open ? "Đang mở" : "Đang ẩn"}
                </button>
                <RowActions>
                  <RowButton
                    icon="up"
                    about={name}
                    disabled={busy || i === 0}
                    onClick={() => move(i, i - 1)}
                  >
                    Lên
                  </RowButton>
                  <RowButton
                    icon="down"
                    about={name}
                    disabled={busy || i === list.length - 1}
                    onClick={() => move(i, i + 1)}
                  >
                    Xuống
                  </RowButton>
                  <RowButton icon="edit" about={name} onClick={() => setEditing(info)}>
                    Sửa
                  </RowButton>
                  {open && (
                    <RowLink to={subjectHome(subject)} icon="view" about={name}>
                      Xem
                    </RowLink>
                  )}
                </RowActions>
              </li>
            );
          })}
        </ul>
      </ListFrame>
      {editing && (
        <Dialog title={`Sửa môn ${editing.name}`} wide onClose={() => setEditing(null)}>
          <SubjectForm
            info={editing}
            onDone={() => setEditing(null)}
            onRemove={
              isEmpty(editing) && editing.subject !== CODING_SUBJECT
                ? () => {
                    setEditing(null);
                    void remove(editing);
                  }
                : undefined
            }
          />
        </Dialog>
      )}
      {question}
    </>
  );
}

function SubjectForm({
  info,
  onDone,
  onRemove,
}: {
  info?: SubjectInfo;
  onDone: () => void;
  /** Chỉ môn chưa có gì mới xoá được. */
  onRemove?: () => void;
}) {
  const [name, setName] = useState(info?.name ?? "");
  // Chưa tự gõ đường dẫn thì nó đi theo tên môn.
  const [typedSlug, setTypedSlug] = useState(info?.slug ?? null);
  const slug = typedSlug ?? slugOf(name);
  const [summary, setSummary] = useState(info?.summary ?? "");
  const [mark, setMark] = useState(info?.mark ?? "");
  const [color, setColor] = useState<SubjectColor>(info?.color ?? "blue");
  const [icon, setIcon] = useState<IconOf>(info?.icon ?? "book");
  /** undefined: chưa đổi ảnh. null: bỏ ảnh. */
  const [cover, setCover] = useState<{ id: string; url: string } | null>();
  const image = cover === undefined ? (info?.cover ?? null) : (cover?.url ?? null);
  const fixed = info?.subject === CODING_SUBJECT;
  const { errors, failure, pending, onSubmit } = useSubmit({
    schema: info ? saveSubjectBodySchema : createSubjectInputSchema,
    read: (values) => ({
      ...values,
      slug,
      ...(info && { open: fixed || values.open === "on" }),
      ...(cover !== undefined && { coverId: cover?.id ?? null }),
    }),
    async send(input) {
      setSubjects(
        info
          ? await subjectDesk.save(info.subject, saveSubjectBodySchema.parse(input))
          : await subjectDesk.create(input),
      );
      onDone();
    },
  });
  return (
    <form
      noValidate
      aria-label={info ? `Sửa môn ${info.name}` : "Môn mới"}
      className="grid items-start gap-x-10 gap-y-6 lg:grid-cols-[minmax(0,1fr)_19rem]"
      onSubmit={(e) => void onSubmit(e)}
    >
      <div className="grid min-w-0 gap-5">
        <TextField
          name="name"
          label="Tên môn"
          placeholder="Âm nhạc"
          maxLength={40}
          value={name}
          error={errors.name}
          onChange={(e) => setName(e.target.value)}
        />
        <TextField
          name="slug"
          label="Đường dẫn"
          hint={
            fixed
              ? "Môn có máy chấm giữ nguyên đường dẫn."
              : info
                ? "Đổi thì liên kết cũ tới môn này không mở được nữa."
                : `Khu của môn nằm ở /${slug || "am-nhac"}`
          }
          maxLength={40}
          value={slug}
          disabled={fixed}
          error={errors.slug}
          onChange={(e) => setTypedSlug(e.target.value)}
        />
        <TextField
          name="summary"
          label="Một dòng giới thiệu"
          placeholder="Nhạc lí, hát, nhạc cụ"
          hint="Hiện dưới tên môn ở trang đầu của môn."
          maxLength={120}
          value={summary}
          error={errors.summary}
          onChange={(e) => setSummary(e.target.value)}
        />
        <div>
          <p className="mb-1">Ảnh thẻ</p>
          <ImagePick
            purpose="course_cover"
            label={image ? "Đổi ảnh" : "Tải ảnh lên"}
            onPicked={(file) => setCover({ id: file.id, url: file.url ?? "" })}
            onRemove={image ? () => setCover(null) : undefined}
          />
          <p className="mt-1 text-sm text-muc-nhat">
            Ảnh ngang, đẹp nhất là 1200 × 675. Không có ảnh thì dùng màu, hình và dòng chữ bên dưới.
          </p>
        </div>
        <Swatches
          name="color"
          legend="Màu"
          list={SUBJECT_COLORS}
          names={COLOR_NAMES}
          value={color}
          onChange={setColor}
          face={(c) => <span className="tq-o-mau size-6" data-mau={c} />}
        />
        <Swatches
          name="icon"
          legend="Hình"
          list={SUBJECT_ICONS}
          names={ICON_NAMES}
          value={icon}
          onChange={setIcon}
          face={(i) => <SubjectIcon name={i} size={44} />}
          color={color}
        />
        <TextField
          name="mark"
          label="Dòng chữ trên bìa"
          placeholder="đô rê mi pha son"
          maxLength={24}
          value={mark}
          error={errors.mark}
          onChange={(e) => setMark(e.target.value)}
        />
        {info && !fixed && (
          <label className="flex min-h-11 items-center gap-3">
            <input type="checkbox" name="open" defaultChecked={info.open} className="size-5" />
            Hiện ở trang chọn môn
          </label>
        )}
        {failure && <FormFailure>{failure.message}</FormFailure>}
        <div className="flex flex-wrap gap-3">
          <Button type="submit" disabled={pending}>
            {pending ? "Đang lưu" : info ? "Lưu" : "Thêm môn"}
          </Button>
          {onRemove && (
            <Button icon="trash" variant="danger" disabled={pending} onClick={onRemove}>
              Xoá môn
            </Button>
          )}
        </div>
      </div>
      <div aria-hidden="true" className="max-lg:hidden">
        <p className="mb-1">Thẻ môn sẽ trông như này</p>
        <div className="tq-the-mon" data-mau={color}>
          <SubjectCover info={{ cover: image, color, icon, mark }} />
          <div>
            <SubjectIcon name={icon} />
            <div className="min-w-0 flex-1">
              <p className="tq-ten-mon">{name || "Tên môn"}</p>
            </div>
            <span>
              <Icon name="right" />
            </span>
          </div>
        </div>
      </div>
    </form>
  );
}

/** Chọn màu hoặc hình bằng mắt. Vẫn là nút radio thật, có tên đọc được. */
function Swatches<T extends string>({
  name,
  legend,
  list,
  names,
  value,
  onChange,
  face,
  color,
}: {
  name: string;
  legend: string;
  list: readonly T[];
  names: Record<T, string>;
  value: T;
  onChange: (value: T) => void;
  face: (value: T) => ReactNode;
  color?: SubjectColor;
}) {
  return (
    <fieldset className="min-w-0">
      <legend className="mb-1">{legend}</legend>
      <div className="flex flex-wrap gap-2" data-mau={color}>
        {list.map((item) => (
          <label key={item} className="tq-chon-o" title={names[item]}>
            <input
              type="radio"
              name={name}
              value={item}
              aria-label={names[item]}
              checked={item === value}
              onChange={() => onChange(item)}
              className="sr-only"
            />
            {face(item)}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
