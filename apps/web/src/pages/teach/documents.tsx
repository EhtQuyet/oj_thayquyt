import {
  createDocumentInputSchema,
  DEFAULT_SUBJECT,
  type TeacherDocument,
} from "@thayquyt/contracts";
import { Button, Dialog, TextAreaField, TextField, useConfirm } from "@thayquyt/ui";
import { useState } from "react";
import { Link } from "react-router";
import { CreateButton } from "../../create-button.tsx";
import { FilePick } from "../../file-pick.tsx";
import { fileSize } from "../../lib/files.ts";
import { useTeachingSubject } from "../../lib/here.ts";
import { documentDesk } from "../../lib/library.ts";
import { subjectLine, subjectName } from "../../lib/subjects.ts";
import { useLoad } from "../../lib/use-load.ts";
import { useSubmit } from "../../lib/use-submit.ts";
import { ListFrame, useQuickFind } from "../../list-frame.tsx";
import { LoadView } from "../../load-view.tsx";
import { DeskHead } from "../../page-head.tsx";
import { RowActions, RowButton } from "../../row-actions.tsx";
import { SubjectFields } from "../../subject-fields.tsx";
import { TaskFailure, useTask } from "../../task.tsx";
import { FormFailure } from "../account/parts.tsx";
import { FirstOne } from "./first-one.tsx";
import { ShareLamp, usePublisher, useShareSteps } from "./share.tsx";

export function TeachDocumentsPage() {
  const { state, retry } = useLoad(documentDesk.list);
  /** Danh sách mới nhất sau mỗi lần thêm, sửa; null là chưa đổi gì. */
  const [fresh, setFresh] = useState<TeacherDocument[] | null>(null);
  const list = fresh ?? (state.status === "ready" ? state.data : null);
  return (
    <>
      <title>Tài liệu - ThayQuyt</title>
      <DeskHead
        title="Tài liệu"
        lead="Đề cương, phiếu bài tập, đề thi để học sinh xem và tải về ở trang của từng môn."
        actions={
          list &&
          list.length > 0 && (
            <CreateButton label="Thêm tài liệu">
              {(close) => (
                <DocumentForm
                  onDone={(next) => {
                    setFresh(next);
                    close();
                  }}
                />
              )}
            </CreateButton>
          )
        }
      />
      {list?.length === 0 ? (
        <FirstOne art="books" steps={["Chọn tệp và đặt tên", "Chọn môn và lớp", "Mở cho học sinh"]}>
          <DocumentForm onDone={setFresh} />
        </FirstOne>
      ) : (
        <LoadView state={state} retry={retry} what="tài liệu">
          {(first) => <List items={fresh ?? first} onChange={setFresh} />}
        </LoadView>
      )}
    </>
  );
}

const COLUMNS = "md:grid-cols-[minmax(0,1fr)_10rem_22rem]";

function List({
  items,
  onChange,
}: {
  items: TeacherDocument[];
  onChange: (items: TeacherDocument[]) => void;
}) {
  const subject = useTeachingSubject();
  const ofSubject = subject ? items.filter((d) => d.subject === subject) : items;
  const { found, box } = useQuickFind(ofSubject);
  const { busy, failure, run } = useTask();
  const [ask, dialog] = useConfirm();
  const [editing, setEditing] = useState<TeacherDocument | null>(null);
  const stepsOf = useShareSteps();
  async function remove({ id, title }: TeacherDocument) {
    const yes = await ask({
      title: `Xoá "${title}"?`,
      text: "Học sinh không xem được tệp này nữa, và tệp bị xoá khỏi kho sau vài ngày.",
      action: "Xoá tài liệu",
    });
    if (yes) await run(async () => onChange(await documentDesk.remove(id)));
  }
  return (
    <ListFrame title="Các tài liệu" count={ofSubject.length} tools={box}>
      {dialog}
      {editing && (
        <Dialog title="Sửa tài liệu" onClose={() => setEditing(null)}>
          <DocumentForm
            initial={editing}
            onDone={(next) => {
              onChange(next);
              setEditing(null);
            }}
          />
        </Dialog>
      )}
      <TaskFailure failure={failure} />
      {found.length === 0 && (
        <p>
          {subject && ofSubject.length === 0
            ? `Chưa có tài liệu ${subjectName(subject)} nào.`
            : "Không có tài liệu nào khớp."}
        </p>
      )}
      <ul className="tq-ds" hidden={found.length === 0}>
        <li aria-hidden="true" className={`tq-dau-bang grid gap-x-6 max-md:hidden ${COLUMNS}`}>
          <span>Tài liệu</span>
          <span>Học sinh thấy</span>
          <span>Thao tác</span>
        </li>
        {found.map((doc) => (
          <li key={doc.id} className={`grid items-center gap-x-6 gap-y-1.5 ${COLUMNS}`}>
            <div className="min-w-0">
              <Link to={`/soan/tai-lieu/${doc.id}`} className="tq-phu-dong wrap-anywhere">
                {doc.title}
              </Link>
              <p className="text-sm text-muc-nhat wrap-anywhere">
                {subjectLine(doc)}. {doc.file.name}, {fileSize(doc.file.size)}.
                {!doc.own && ` ${doc.author} gửi.`}
              </p>
            </div>
            <ShareLamp share={doc.share} />
            <RowActions>
              {stepsOf(doc).map(({ action, label }) => (
                <RowButton
                  key={action}
                  icon={action === "open" ? "check" : "close"}
                  about={doc.title}
                  disabled={busy}
                  onClick={() =>
                    void run(async () => onChange(await documentDesk.share(doc.id, action)))
                  }
                >
                  {label}
                </RowButton>
              ))}
              <RowButton icon="edit" about={doc.title} onClick={() => setEditing(doc)}>
                Sửa
              </RowButton>
              <RowButton
                icon="trash"
                danger
                about={doc.title}
                disabled={busy}
                onClick={() => void remove(doc)}
              >
                Xoá
              </RowButton>
            </RowActions>
          </li>
        ))}
      </ul>
    </ListFrame>
  );
}

function DocumentForm({
  initial,
  onDone,
}: {
  initial?: TeacherDocument;
  onDone: (list: TeacherDocument[]) => void;
}) {
  const teaching = useTeachingSubject();
  const [title, setTitle] = useState(initial?.title ?? "");
  const [about, setAbout] = useState({
    subject: initial?.subject ?? teaching ?? DEFAULT_SUBJECT,
    grade: initial?.grade ? String(initial.grade) : null,
  });
  const [file, setFile] = useState(initial?.file ?? null);
  const publisher = usePublisher();
  const [openNow, setOpenNow] = useState(true);
  const { errors, failure, pending, onSubmit } = useSubmit({
    schema: createDocumentInputSchema,
    read: (values) => ({ ...values, ...about, title, fileId: file?.id ?? "" }),
    send: async (body) => {
      if (initial) return onDone(await documentDesk.save(initial.id, body));
      const list = await documentDesk.create(body);
      const made = list.find((d) => d.file.id === body.fileId);
      // Tài liệu đã lưu rồi: mở chưa được thì danh sách vẫn ghi "Chỉ mình bạn", bấm mở lại ở đó.
      onDone(openNow && made ? await documentDesk.share(made.id, "open").catch(() => list) : list);
    },
  });
  return (
    <form
      noValidate
      aria-label={initial ? "Sửa tài liệu" : "Thêm tài liệu"}
      className="grid gap-5"
      onSubmit={(e) => void onSubmit(e)}
    >
      <FilePick
        purpose="lesson_file"
        label="Chọn tệp"
        value={file}
        error={errors.fileId}
        onPicked={(picked) => {
          setFile(picked);
          // Đỡ phải gõ lại: lấy tên tệp làm tên tài liệu, sửa được ngay bên dưới.
          setTitle((now) => now || picked.name.replace(/\.[^.]+$/, "").slice(0, 120));
        }}
      />
      <TextField
        name="title"
        label="Tên tài liệu"
        placeholder="Đề cương ôn tập học kỳ 1"
        maxLength={120}
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        error={errors.title}
      />
      <TextAreaField
        name="description"
        label="Giới thiệu ngắn"
        hint="Không bắt buộc."
        rows={2}
        maxLength={500}
        defaultValue={initial?.description}
        error={errors.description}
      />
      <SubjectFields
        subject={about.subject}
        grade={about.grade}
        onChange={(change) => setAbout({ ...about, ...change })}
        error={errors.grade}
      />
      {!initial && (
        <label className="flex min-h-11 cursor-pointer items-center gap-2.5">
          <input
            type="checkbox"
            className="size-5 accent-chinh"
            checked={openNow}
            onChange={(e) => setOpenNow(e.target.checked)}
          />
          {publisher ? "Mở cho học sinh xem ngay" : "Gửi duyệt ngay để mở cho học sinh"}
        </label>
      )}
      {failure && <FormFailure>{failure.message}</FormFailure>}
      <div>
        <Button type="submit" disabled={pending}>
          {pending ? "Đang lưu" : initial ? "Lưu tài liệu" : "Thêm tài liệu"}
        </Button>
      </div>
    </form>
  );
}
