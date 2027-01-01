import {
  createJourneyInputSchema,
  DEFAULT_SUBJECT,
  type JourneySummary,
} from "@thayquyt/contracts";
import { Button, Chips, SelectField, TextField, useConfirm } from "@thayquyt/ui";
import { useState } from "react";
import { Link, useNavigate } from "react-router";
import { CreateButton } from "../../../create-button.tsx";
import { useTeachingSubject } from "../../../lib/here.ts";
import { journeyDesk } from "../../../lib/library.ts";
import {
  gradeOptions,
  journeyPath,
  subjectInfo,
  subjectLine,
  subjectName,
  subjectOptions,
} from "../../../lib/subjects.ts";
import { useLoad } from "../../../lib/use-load.ts";
import { useSubmit } from "../../../lib/use-submit.ts";
import { ListFrame, useQuickFind } from "../../../list-frame.tsx";
import { LoadView } from "../../../load-view.tsx";
import { DeskHead } from "../../../page-head.tsx";
import { RowActions, RowButton, RowLink } from "../../../row-actions.tsx";
import { TaskFailure, useTask } from "../../../task.tsx";
import { FormFailure } from "../../account/parts.tsx";
import { FirstOne } from "../first-one.tsx";
import { ShareLamp, usePublisher, useShareSteps } from "../share.tsx";

export function TeachJourneysPage() {
  const { state, retry } = useLoad(journeyDesk.list);
  const none = state.status === "ready" && state.data.length === 0;
  return (
    <>
      <title>Hành trình - ThayQuyt</title>
      <DeskHead
        icon="signpost"
        title="Hành trình"
        lead="Ghép các bộ câu hỏi thành một chặng có nhiều ải, cuối chặng là Thần Hộ Môn."
        actions={!none && <CreateButton label="Chặng mới">{() => <NewChapter />}</CreateButton>}
      />
      {none ? (
        <FirstOne
          art="slip"
          steps={[
            "Đặt tên chặng, chọn môn và lớp",
            "Thêm các ải và câu hỏi",
            "Giao cho lớp, hoặc mở cho mọi học sinh",
          ]}
        >
          <NewChapter />
        </FirstOne>
      ) : (
        <LoadView state={state} retry={retry} what="các chặng hành trình">
          {(items) => <List initial={items} />}
        </LoadView>
      )}
    </>
  );
}

function NewChapter() {
  const navigate = useNavigate();
  const teaching = useTeachingSubject() ?? DEFAULT_SUBJECT;
  const { errors, failure, pending, onSubmit } = useSubmit({
    schema: createJourneyInputSchema,
    async send(body) {
      await navigate(`/soan/hanh-trinh/${(await journeyDesk.create(body)).id}`);
    },
  });
  return (
    <form
      noValidate
      aria-label="Tạo chặng"
      className="grid gap-5"
      onSubmit={(e) => void onSubmit(e)}
    >
      <TextField
        name="title"
        label="Tên chặng"
        placeholder="Phân số"
        maxLength={80}
        error={errors.title}
      />
      <Chips name="subject" legend="Môn" options={subjectOptions()} defaultValue={teaching} />
      <SelectField name="grade" label="Lớp" defaultValue="" error={errors.grade}>
        <option value="" disabled>
          Chọn lớp
        </option>
        {gradeOptions().map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </SelectField>
      {failure && <FormFailure>{failure.message}</FormFailure>}
      <div>
        <Button type="submit" disabled={pending}>
          {pending ? "Đang tạo" : "Tạo và soạn"}
        </Button>
      </div>
    </form>
  );
}

const COLUMNS =
  "xl:grid-cols-[minmax(0,1fr)_6rem_8rem_22rem] 2xl:grid-cols-[minmax(0,1fr)_7rem_10rem_9rem_26rem]";

function List({ initial }: { initial: JourneySummary[] }) {
  const [items, setItems] = useState(initial);
  const { busy, failure, run } = useTask();
  const [ask, dialog] = useConfirm();
  const subject = useTeachingSubject();
  const ofSubject = subject ? items.filter((c) => c.subject === subject) : items;
  const { found, box } = useQuickFind(ofSubject);
  const stepsOf = useShareSteps();
  const publisher = usePublisher();
  async function remove({ id, title }: JourneySummary) {
    const yes = await ask({
      title: `Xoá chặng "${title}"?`,
      text: "Các ải của chặng mất hẳn. Bộ câu hỏi vẫn còn trong mục Trắc nghiệm.",
      action: "Xoá chặng",
    });
    if (yes) await run(async () => setItems(await journeyDesk.remove(id)));
  }
  return (
    <ListFrame title="Các chặng" count={ofSubject.length} tools={box}>
      {dialog}
      <TaskFailure failure={failure} />
      {found.length === 0 && (
        <p>
          {subject && ofSubject.length === 0
            ? `Chưa có chặng ${subjectName(subject)} nào.`
            : "Không có chặng nào khớp."}
        </p>
      )}
      <ul className="tq-ds" hidden={found.length === 0}>
        <li aria-hidden="true" className={`tq-dau-bang grid gap-x-6 max-xl:hidden ${COLUMNS}`}>
          <span>Chặng</span>
          <span>Số ải</span>
          <span className="max-2xl:hidden">Đã giao</span>
          <span>Học sinh thấy</span>
          <span>Thao tác</span>
        </li>
        {found.map((chapter) => (
          <li key={chapter.id} className={`grid items-center gap-x-6 gap-y-1.5 ${COLUMNS}`}>
            <div className="min-w-0">
              <Link
                to={`/soan/hanh-trinh/${chapter.id}`}
                className="tq-phu-dong justify-self-start wrap-anywhere"
              >
                {chapter.title}
              </Link>
              <p className="text-sm text-muc-nhat">
                {subjectLine(chapter)}
                {!chapter.own && `. ${chapter.author} soạn`}
              </p>
            </div>
            <span>{chapter.levelCount} ải</span>
            <span className="text-muc-nhat xl:max-2xl:hidden">
              {chapter.usedCount > 0 ? `Trong ${chapter.usedCount} bài giao` : "Chưa giao lần nào"}
            </span>
            <ShareLamp share={chapter.share} />
            <RowActions>
              {chapter.levelCount > 0 && publisher && chapter.share !== "open" && (
                <RowLink
                  main
                  to={`/soan/duyet/hanh-trinh/${chapter.id}`}
                  icon="check"
                  about={chapter.title}
                >
                  Duyệt câu hỏi
                </RowLink>
              )}
              {chapter.levelCount > 0 &&
                stepsOf(chapter)
                  // Người duyệt đọc câu rồi mở ngay ở màn duyệt.
                  .filter(({ action }) => action === "close" || !publisher)
                  .map(({ action, label }) => (
                    <RowButton
                      key={action}
                      icon={action === "open" ? "check" : "close"}
                      about={chapter.title}
                      disabled={busy}
                      onClick={() =>
                        void run(async () => {
                          const { share } = await journeyDesk.share(chapter.id, action);
                          setItems((now) =>
                            now
                              .map((c) => (c.id === chapter.id ? { ...c, share } : c))
                              .filter((c) => c.own || c.share !== "private"),
                          );
                        })
                      }
                    >
                      {label}
                    </RowButton>
                  ))}
              <RowLink to={`/soan/hanh-trinh/${chapter.id}`} icon="edit" about={chapter.title}>
                Soạn
              </RowLink>
              {chapter.levelCount > 0 && subjectInfo(chapter.subject)?.open && (
                <RowLink
                  to={`${journeyPath(chapter.subject)}?chang=${chapter.id}`}
                  icon="view"
                  about={chapter.title}
                >
                  Chơi thử
                </RowLink>
              )}
              {chapter.own && chapter.usedCount === 0 && (
                <RowButton
                  icon="trash"
                  danger
                  disabled={busy}
                  about={chapter.title}
                  onClick={() => void remove(chapter)}
                >
                  Xoá
                </RowButton>
              )}
            </RowActions>
          </li>
        ))}
      </ul>
    </ListFrame>
  );
}
