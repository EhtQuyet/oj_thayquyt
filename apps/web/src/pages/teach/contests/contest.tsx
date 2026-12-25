import {
  type ContestAudience,
  type ContestBoard,
  contestGaps,
  type ContestScoring,
  type ExamAction,
  type SaveContestBody,
  saveContestBodySchema,
  type TeacherContest,
} from "@thayquyt/contracts";
import { Button, Chips, TextAreaField, TextField, useConfirm } from "@thayquyt/ui";
import { useCallback, useState } from "react";
import { Link, useParams } from "react-router";
import { Lamp } from "../../../lamp.tsx";
import { contestDesk, letter, SCORINGS, useFresh } from "../../../lib/contests.ts";
import { moment, period } from "../../../lib/time.ts";
import { useLoad } from "../../../lib/use-load.ts";
import { ListFrame } from "../../../list-frame.tsx";
import { LoadView } from "../../../load-view.tsx";
import { NotHere } from "../../../not-here.tsx";
import { DeskHead } from "../../../page-head.tsx";
import { TaskFailure, useTask } from "../../../task.tsx";
import { examPhase } from "../../classes/parts.tsx";
import { Board } from "../../contests/board.tsx";
import { MomentField, useSection } from "../classes/parts.tsx";
import { ProblemPicks } from "../classes/problem-picks.tsx";
import { Similarity } from "../classes/similarity.tsx";
import { Part, useEditor } from "../use-editor.tsx";

const REFRESH_MS = 30_000;

export function TeachContestPage() {
  const { id = "" } = useParams();
  const load = useCallback(() => contestDesk.get(id), [id]);
  const { state, retry } = useLoad(load);
  return (
    <LoadView page state={state} retry={retry} what="contest">
      {(contest) =>
        contest ? (
          <View key={contest.id} initial={contest} />
        ) : (
          <NotHere title="Không có contest này">
            Có thể đây là contest của người khác. <Link to="/soan/contest">Về danh sách</Link>
          </NotHere>
        )
      }
    </LoadView>
  );
}

const SECTIONS = { "bang-diem": "Bảng điểm", "so-code": "So code", "noi-dung": "Nội dung" };
type Draft = Omit<SaveContestBody, "problems"> & {
  problems: (SaveContestBody["problems"][number] & { title?: string })[];
};
type Editor = ReturnType<typeof useEditor<TeacherContest, Draft, typeof saveContestBodySchema>>;

function View({ initial }: { initial: TeacherContest }) {
  const editor = useEditor<TeacherContest, Draft, typeof saveContestBodySchema>({
    initial,
    schema: saveContestBodySchema,
    send: (content) => contestDesk.save(initial.id, content),
  });
  const { item: contest, setItem } = editor;
  const live = contest.status === "published";
  const { here, tabs } = useSection(SECTIONS, live ? "bang-diem" : "noi-dung", {
    hidden: live ? [] : ["bang-diem", "so-code"],
  });
  const { startsAt, endsAt } = contest;
  return (
    <>
      <title>{`${contest.title} - ThayQuyt`}</title>
      {editor.leaveDialog}
      <DeskHead
        title={contest.title}
        back={{ to: "/soan/contest", label: "Các contest" }}
        lead={
          <>
            {startsAt && endsAt ? `${period(startsAt, endsAt)}. ` : "Chưa đặt giờ. "}
            {SCORINGS[contest.scoring].name}, {contest.problems.length} bài.
          </>
        }
        tabs={live && tabs}
      >
        <Publish contest={contest} unsaved={editor.unsaved} onChange={setItem} />
      </DeskHead>
      {here === "bang-diem" ? (
        <Scores initial={contest} />
      ) : here === "so-code" ? (
        <Similarity kind="contests" id={contest.id} />
      ) : live ? (
        <Content contest={contest} />
      ) : (
        <EditForm editor={editor} />
      )}
    </>
  );
}

function Publish({
  contest,
  unsaved,
  onChange,
}: {
  contest: TeacherContest;
  unsaved: boolean;
  onChange: (contest: TeacherContest) => void;
}) {
  const { busy, failure, run } = useTask();
  const [ask, dialog] = useConfirm();
  const [now] = useState(() => Date.now());
  const live = contest.status === "published";
  const gaps = contestGaps(contest, now);
  const open = contest.audience === "public";
  const move = (action: ExamAction) =>
    run(async () => onChange(await contestDesk.move(contest.id, action)));

  async function publish() {
    const yes = await ask({
      title: `Mở "${contest.title}"?`,
      text: `${open ? "Mọi tài khoản trên trang đều thấy và ghi tên được." : "Học sinh các lớp đã chọn nhận thông báo."} Từ lúc đó đề và luật không sửa được, và chỉ rút về được khi chưa ai ghi tên.`,
      action: "Mở contest",
    });
    if (yes) await move("publish");
  }
  return (
    <div className="mt-3 border-t border-ke pt-3">
      {dialog}
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <Lamp den={live ? "xanh" : undefined}>
          {live
            ? open
              ? "Đã mở cho mọi người"
              : `Đã mở cho ${contest.classroomIds.length} lớp`
            : "Đang soạn, học sinh chưa thấy"}
        </Lamp>
        {!live && (
          <Button disabled={busy || unsaved || gaps.length > 0} onClick={() => void publish()}>
            Mở contest
          </Button>
        )}
        {live && contest.rows.length === 0 && (
          <Button variant="secondary" disabled={busy} onClick={() => void move("withdraw")}>
            Rút về để sửa
          </Button>
        )}
        {!live && (unsaved || gaps.length > 0) && (
          <p className="min-w-0 flex-1 basis-60">
            {unsaved ? "Lưu bài trước rồi mới mở được." : gaps.join(" ")}
          </p>
        )}
      </div>
      <TaskFailure failure={failure} />
    </div>
  );
}

function Scores({ initial }: { initial: TeacherContest }) {
  const load = useCallback(() => contestDesk.get(initial.id), [initial.id]);
  const running = examPhase(initial, Date.parse(initial.serverNow)) !== "over";
  const { value, refresh } = useFresh(initial, load, running ? REFRESH_MS : null);
  const { rows, scoring, problems, serverNow } = value;
  return (
    <ListFrame
      title="Bảng điểm"
      tools={
        <>
          <span className="text-sm text-muc-nhat">Tính tới {moment(serverNow)}</span>
          <Button variant="secondary" onClick={() => void refresh()}>
            Xem mới nhất
          </Button>
        </>
      }
    >
      {rows.length === 0 ? (
        <p>Chưa ai ghi tên. Có người ghi tên là tên hiện ở đây.</p>
      ) : (
        <>
          <Board rows={rows} scoring={scoring} problems={problems} />
          <p className="text-sm text-muc-nhat">
            Bạn thấy tên thật. Học sinh chỉ thấy biệt danh của bạn nào đã đặt và không ẩn mình, còn
            lại là số báo danh.
          </p>
        </>
      )}
    </ListFrame>
  );
}

function Content({ contest }: { contest: TeacherContest }) {
  const { problems, scoring, board, instructions, audience, classrooms, classroomIds } = contest;
  const chosen = classrooms.filter((c) => classroomIds.includes(c.id)).map((c) => c.name);
  return (
    <div className="grid max-w-4xl gap-5 pt-5">
      <p>Contest đã mở nên đề và luật không sửa được nữa.</p>
      <Part title="Đề thi">
        <ol className="tq-ds">
          {problems.map((p, i) => (
            <li key={p.id} className="flex justify-between gap-6 wrap-anywhere">
              <span>
                <span className="mr-3 font-ma font-semibold">{letter(i)}</span>
                {p.title}
              </span>
              {scoring === "ioi" && <span className="shrink-0">{p.points} điểm</span>}
            </li>
          ))}
        </ol>
      </Part>
      <Part title={SCORINGS[scoring].name}>
        <ul className="list-disc pl-5">
          {SCORINGS[scoring].rules.map((rule) => (
            <li key={rule}>{rule}</li>
          ))}
          <li>{board === "live" ? "Bảng điểm hiện trong lúc thi." : "Bảng điểm hiện sau giờ."}</li>
          <li>{audience === "public" ? "Mở cho mọi người." : `Mở cho ${chosen.join(", ")}.`}</li>
        </ul>
        {instructions && <p className="whitespace-pre-line wrap-anywhere">{instructions}</p>}
      </Part>
    </div>
  );
}

const options = <K extends string>(names: Record<K, string>) =>
  (Object.keys(names) as K[]).map((value) => ({ value, label: names[value] }));

function EditForm({
  editor: { item, content, errors, edit, formProps, saveBar },
}: {
  editor: Editor;
}) {
  const { problems, scoring, audience, classroomIds } = content;
  return (
    <form {...formProps} className="max-w-4xl pt-4">
      {saveBar}
      <div className="grid gap-5 pt-5">
        <Part title="Contest">
          <TextField
            name="title"
            label="Tên contest"
            maxLength={120}
            value={content.title}
            onChange={(e) => edit({ title: e.target.value })}
            error={errors.title}
          />
          <TextAreaField
            name="instructions"
            label="Lời dặn thí sinh"
            hint="Hiện ở phần thể lệ. Cách tính điểm đã có sẵn nên không cần viết lại. Có thể bỏ trống."
            rows={2}
            maxLength={3000}
            className="tq-tu-gian"
            value={content.instructions}
            onChange={(e) => edit({ instructions: e.target.value })}
            error={errors.instructions}
          />
          <div className="grid gap-5 sm:grid-cols-2">
            <MomentField
              name="startsAt"
              label="Bắt đầu"
              value={content.startsAt}
              onChange={(startsAt) => edit({ startsAt })}
              error={errors.startsAt}
            />
            <MomentField
              name="endsAt"
              label="Kết thúc"
              value={content.endsAt}
              onChange={(endsAt) => edit({ endsAt })}
              error={errors.endsAt}
            />
          </div>
          <p className="text-muc-nhat">
            Giờ Việt Nam. Mọi thí sinh dùng chung một đồng hồ, vào trễ thì còn ít giờ hơn.
          </p>
        </Part>
        <Part title="Dành cho ai">
          {item.canOpenPublic && (
            <Chips
              name="audience"
              legend="Ai được ghi tên"
              options={options<ContestAudience>({
                classes: "Các lớp đã chọn",
                public: "Mọi tài khoản trên trang",
              })}
              value={audience}
              onChange={(v) => edit({ audience: v as ContestAudience })}
              error={errors.audience}
            />
          )}
          {audience === "classes" && (
            <fieldset className="min-w-0">
              <legend className="mb-2">Các lớp tham gia</legend>
              {item.classrooms.length === 0 ? (
                <p>
                  Bạn chưa có lớp nào đang mở. <Link to="/soan/lop">Tạo lớp trước</Link>
                </p>
              ) : (
                <ul className="grid gap-2 sm:grid-cols-2">
                  {item.classrooms.map(({ id, name }) => (
                    <li key={id}>
                      <label className="tq-dap-an">
                        <input
                          type="checkbox"
                          className="sr-only"
                          checked={classroomIds.includes(id)}
                          onChange={(e) =>
                            edit({
                              classroomIds: e.target.checked
                                ? [...classroomIds, id]
                                : classroomIds.filter((c) => c !== id),
                            })
                          }
                        />
                        <span className="tq-dau" data-nhieu />
                        <span className="min-w-0 wrap-anywhere">{name}</span>
                      </label>
                    </li>
                  ))}
                </ul>
              )}
              {errors.classroomIds && <p className="mt-1 text-but-do">{errors.classroomIds}</p>}
            </fieldset>
          )}
        </Part>
        <Part title="Cách tính điểm">
          <Chips
            name="scoring"
            legend="Xếp hạng theo"
            options={options<ContestScoring>({
              ioi: SCORINGS.ioi.name,
              icpc: SCORINGS.icpc.name,
            })}
            value={scoring}
            onChange={(v) => edit({ scoring: v as ContestScoring })}
          />
          <ul className="list-disc pl-5 text-muc-nhat">
            {SCORINGS[scoring].rules.map((rule) => (
              <li key={rule}>{rule}</li>
            ))}
          </ul>
          <Chips
            name="board"
            legend="Học sinh xem bảng điểm"
            options={options<ContestBoard>({ live: "Ngay trong giờ", after: "Sau khi hết giờ" })}
            value={content.board}
            onChange={(v) => edit({ board: v as ContestBoard })}
          />
        </Part>
        <Part
          title="Đề thi"
          note="Lấy từ kho bài đang mở, nên có thể em nào đó đã luyện bài này rồi. Lúc thi, bài đầu là A, bài sau là B."
        >
          <ProblemPicks
            problems={problems}
            errors={errors}
            pointed={scoring === "ioi"}
            initialPoints={100}
            onChange={(next) => edit({ problems: next })}
          />
        </Part>
      </div>
    </form>
  );
}
