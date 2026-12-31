import {
  type PaperKind,
  type SavePaperBody,
  savePaperBodySchema,
  type TeacherPaper,
} from "@thayquyt/contracts";
import { Button, SelectField, TextAreaField, TextField } from "@thayquyt/ui";
import { useCallback } from "react";
import { Link, useParams } from "react-router";
import { Lamp } from "../../../lamp.tsx";
import { letter } from "../../../lib/contests.ts";
import { duration, options } from "../../../lib/course-labels.ts";
import { PAPER_KINDS, paperDesk } from "../../../lib/papers.ts";
import { useLoad } from "../../../lib/use-load.ts";
import { LoadView } from "../../../load-view.tsx";
import { NotHere } from "../../../not-here.tsx";
import { DeskHead } from "../../../page-head.tsx";
import { ActionLink } from "../../../primary-link.tsx";
import { useTask } from "../../../task.tsx";
import { ProblemPicks } from "../classes/problem-picks.tsx";
import { EditBar, Part, useEditor } from "../use-editor.tsx";

export function TeachPaperPage() {
  const { id = "" } = useParams();
  const load = useCallback(() => paperDesk.get(id), [id]);
  const { state, retry } = useLoad(load);
  return (
    <LoadView page state={state} retry={retry} what="đề thi">
      {(paper) =>
        paper ? (
          <View key={paper.id} initial={paper} />
        ) : (
          <NotHere title="Không có đề này">
            <Link to="/soan/de-thi">Về danh sách đề</Link>
          </NotHere>
        )
      }
    </LoadView>
  );
}

type Draft = Omit<SavePaperBody, "problems"> & {
  problems: (SavePaperBody["problems"][number] & { title?: string })[];
};
const LENGTHS = [90, 120, 150, 180];

function View({ initial }: { initial: TeacherPaper }) {
  const editor = useEditor<TeacherPaper, Draft, typeof savePaperBodySchema>({
    initial,
    schema: savePaperBodySchema,
    send: (content) => paperDesk.save(initial.id, content),
  });
  const { item, setItem, content, unsaved, errors, edit, save } = editor;
  const { busy, failure, run } = useTask();
  const live = item.status === "published";
  const { problems } = content;
  const total = problems.reduce((sum, p) => sum + (Number(p.points) || 0), 0);
  const move = (action: "publish" | "withdraw") =>
    void run(async () => setItem(await paperDesk.move(item.id, action)));
  const note =
    Object.keys(errors).length > 0
      ? "Có ô cần sửa."
      : unsaved
        ? "Có thay đổi chưa lưu."
        : live
          ? "Đã lưu, học sinh đang thấy bản này."
          : item.problems.length === 0
            ? "Thêm ít nhất một bài rồi mở được."
            : "Đủ rồi, mở được.";
  return (
    <>
      <title>{`${item.title} - ThayQuyt`}</title>
      {editor.leaveDialog}
      <DeskHead
        title={item.title}
        back={{ to: "/soan/de-thi", label: "Các đề thi" }}
        lead={`${PAPER_KINDS[item.kind]}, năm ${item.year}, ${item.problems.length} bài, ${duration(item.durationMinutes)}.`}
        actions={
          <>
            <Lamp den={live ? "xanh" : undefined}>{live ? "Đang mở" : "Đang soạn"}</Lamp>
            {live && (
              <>
                <ActionLink icon="view" to={`/tin-hoc/de-thi/${item.id}`}>
                  Xem như học sinh
                </ActionLink>
                <Button
                  icon="close"
                  variant="secondary"
                  disabled={busy}
                  onClick={() => move("withdraw")}
                >
                  Rút về bản nháp
                </Button>
              </>
            )}
          </>
        }
      />
      <EditBar note={note} save={save} failure={failure}>
        {!live && (
          <Button
            variant={unsaved ? "secondary" : "primary"}
            disabled={busy || unsaved || item.problems.length === 0}
            onClick={() => move("publish")}
          >
            Mở đề
          </Button>
        )}
      </EditBar>
      <form
        {...editor.formProps}
        className="mt-4 grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_25rem]"
      >
        <div className="grid min-w-0 gap-5">
          <Part
            title="Các bài trong đề"
            note={
              problems.length === 0
                ? "Lấy từ kho bài đang mở. Đề có bài mới thì soạn ở Bài tập code trước."
                : `${problems.length} bài, tổng ${total} điểm.`
            }
          >
            <ProblemPicks
              problems={problems}
              errors={errors}
              initialPoints={100}
              mark={letter}
              onChange={(next) => edit({ problems: next })}
            />
          </Part>
        </div>
        <div className="grid min-w-0 gap-5">
          <Part title="Thông tin">
            <TextField
              name="title"
              label="Tên đề"
              maxLength={120}
              value={content.title}
              onChange={(e) => edit({ title: e.target.value })}
              error={errors.title}
            />
            <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_7rem]">
              <SelectField
                name="kind"
                label="Loại đề"
                value={content.kind}
                onChange={(e) => edit({ kind: e.target.value as PaperKind })}
                error={errors.kind}
              >
                {options(PAPER_KINDS).map(({ value, label }) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </SelectField>
              <TextField
                name="year"
                label="Năm thi"
                inputMode="numeric"
                value={String(content.year)}
                onChange={(e) => edit({ year: e.target.value })}
                error={errors.year}
              />
            </div>
            <TextField
              name="place"
              label="Nơi ra đề"
              hint="Ví dụ Sở GD&ĐT Nam Định. Để trống được."
              maxLength={120}
              value={content.place}
              onChange={(e) => edit({ place: e.target.value })}
              error={errors.place}
            />
          </Part>
          <Part
            title="Thi thử"
            note="Sửa đề hay đổi giờ chỉ áp dụng cho lượt thi mới, em đang thi giữ nguyên."
          >
            <TextField
              name="durationMinutes"
              label="Thời gian làm bài (phút)"
              inputMode="numeric"
              value={String(content.durationMinutes)}
              onChange={(e) => edit({ durationMinutes: e.target.value })}
              error={errors.durationMinutes}
            />
            <div className="flex flex-wrap gap-2">
              {LENGTHS.map((m) => (
                <Button
                  key={m}
                  variant="secondary"
                  className="tq-nut-nho"
                  aria-pressed={Number(content.durationMinutes) === m}
                  onClick={() => edit({ durationMinutes: m })}
                >
                  {duration(m)}
                </Button>
              ))}
            </div>
            <TextAreaField
              name="instructions"
              label="Lời dặn"
              hint="Có thể bỏ trống."
              rows={2}
              maxLength={3000}
              className="tq-tu-gian"
              value={content.instructions}
              onChange={(e) => edit({ instructions: e.target.value })}
              error={errors.instructions}
            />
          </Part>
        </div>
      </form>
    </>
  );
}
