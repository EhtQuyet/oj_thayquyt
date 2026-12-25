import {
  type ContestAudience,
  type ContestCell,
  contestGaps,
  type ContestScoring,
  type SaveContestBody,
  saveContestBodySchema,
  type TeacherContest,
} from "@thayquyt/contracts";
import { Button, Chips, TextAreaField, TextField, useConfirm } from "@thayquyt/ui";
import { useCallback, useState } from "react";
import { Link, useParams } from "react-router";
import { Lamp } from "../../../lamp.tsx";
import { contestDesk, later, letter, SCORINGS, useFresh } from "../../../lib/contests.ts";
import { duration } from "../../../lib/course-labels.ts";
import { downloadSheet } from "../../../lib/sheet.ts";
import { hour, period, span } from "../../../lib/time.ts";
import { useLoad } from "../../../lib/use-load.ts";
import { ListFrame } from "../../../list-frame.tsx";
import { LoadView } from "../../../load-view.tsx";
import { NotHere } from "../../../not-here.tsx";
import { DeskHead } from "../../../page-head.tsx";
import { TaskFailure, useTask } from "../../../task.tsx";
import { examPhase } from "../../classes/parts.tsx";
import { Board, tieText } from "../../contests/board.tsx";
import { CopyNote } from "../copy.tsx";
import { MomentField, useSection } from "../classes/parts.tsx";
import { ProblemPicks } from "../classes/problem-picks.tsx";
import { Similarity } from "../classes/similarity.tsx";
import { Part, useEditor } from "../use-editor.tsx";

const REFRESH_MS = 15_000;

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

const SECTIONS = { "bang-diem": "Bảng điểm", "so-code": "So code", "noi-dung": "Sửa contest" };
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
        actions={<Status contest={contest} onChange={setItem} />}
        tabs={live && tabs}
      />
      {!live && <CopyNote>Đây là bản sao, học sinh chưa thấy. Đặt giờ thi rồi mở.</CopyNote>}
      {here === "bang-diem" ? (
        <Scores initial={contest} />
      ) : here === "so-code" ? (
        <Similarity kind="contests" id={contest.id} />
      ) : (
        <EditForm editor={editor} />
      )}
    </>
  );
}

/** Contest đang ở đâu, và đường lui khi mở nhầm. */
function Status({
  contest: { id, status, audience, classroomIds, rows },
  onChange,
}: {
  contest: TeacherContest;
  onChange: (contest: TeacherContest) => void;
}) {
  const { busy, failure, run } = useTask();
  const live = status === "published";
  return (
    <>
      <Lamp den={live ? "xanh" : undefined}>
        {!live
          ? "Đang soạn"
          : audience === "public"
            ? "Đã mở cho mọi người"
            : `Đã mở cho ${classroomIds.length} lớp`}
      </Lamp>
      {live && rows.length === 0 && (
        <Button
          variant="secondary"
          disabled={busy}
          onClick={() => void run(async () => onChange(await contestDesk.move(id, "withdraw")))}
        >
          Rút về bản nháp
        </Button>
      )}
      <TaskFailure failure={failure} />
    </>
  );
}

/** Thanh đứng yên khi cuộn: còn thiếu gì, nút lưu và nút mở contest. */
function SaveBar({ editor: { item, setItem, unsaved, errors, save } }: { editor: Editor }) {
  const { busy, failure, run } = useTask();
  const [ask, dialog] = useConfirm();
  const [now] = useState(() => Date.now());
  const live = item.status === "published";
  const gaps = live ? [] : contestGaps(item, now);

  async function publish() {
    const yes = await ask({
      title: `Mở "${item.title}"?`,
      text: `${item.audience === "public" ? "Mọi tài khoản trên trang đều thấy và ghi tên được." : "Học sinh các lớp đã chọn nhận thông báo."} Mở rồi vẫn đổi giờ và sửa được; có bài nộp đầu tiên thì đề và cách tính điểm giữ nguyên.`,
      action: "Mở contest",
    });
    if (yes) await run(async () => setItem(await contestDesk.move(item.id, "publish")));
  }
  const note =
    Object.keys(errors).length > 0
      ? "Có ô cần sửa."
      : unsaved
        ? "Có thay đổi chưa lưu."
        : gaps.length > 0
          ? `Để mở được: ${gaps.join(" ")}`
          : live
            ? "Đã lưu, học sinh đang thấy bản này."
            : "Đủ rồi, mở được.";
  return (
    <div className="tq-khung tq-thanh-soan px-4 sm:px-5">
      {dialog}
      <p role="status" className="min-w-0 flex-1 basis-60 py-2">
        {note}
      </p>
      <div className="flex flex-wrap items-center gap-2 py-1">
        <Button
          type="submit"
          form={save.form}
          title="Ctrl+S"
          variant={unsaved ? "primary" : "secondary"}
          disabled={!unsaved || save.busy}
        >
          {save.busy ? "Đang lưu" : "Lưu thay đổi"}
        </Button>
        {!live && (
          <Button
            variant={unsaved ? "secondary" : "primary"}
            disabled={busy || unsaved || gaps.length > 0}
            onClick={() => void publish()}
          >
            Mở contest
          </Button>
        )}
      </div>
      <TaskFailure failure={save.failure ?? failure} />
    </div>
  );
}

/** ICPC không có điểm từng bài nên ghi bằng chữ. Bài chưa nộp thì để ô trống, không ghi 0. */
const cellText = ({ attempts, solved, earned }: ContestCell, scoring: ContestScoring) =>
  attempts === 0
    ? null
    : scoring === "ioi"
      ? earned
      : `${solved ? "Đúng" : "Chưa đúng"}, ${attempts} lần`;

export const scoreSheet = ({ rows, problems, scoring }: TeacherContest) => [
  [
    "Hạng",
    "Số báo danh",
    "Học sinh",
    ...problems.map(
      (p, i) => `${letter(i)}. ${p.title}${scoring === "ioi" ? ` (${p.points} điểm)` : ""}`,
    ),
    scoring === "icpc" ? "Số bài đúng" : "Tổng điểm",
    scoring === "icpc" ? "Thời gian phạt" : "Đạt điểm sau",
    "Ghi chú",
  ],
  ...rows.map((r) => [
    r.rank,
    r.seat,
    r.name,
    ...r.cells.map((c) => cellText(c, scoring)),
    r.score,
    r.score > 0 ? tieText(scoring, r.penalty) : null,
    r.cells.some((c) => c.judging) ? "Còn bài đang chấm" : null,
  ]),
];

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
          <span className="text-sm text-muc-nhat">
            {running ? "Tự cập nhật, mới nhất lúc" : "Tính tới"} {hour(serverNow)}
          </span>
          <Button variant="secondary" onClick={() => void refresh()}>
            Xem mới nhất
          </Button>
          {rows.length > 0 && (
            <Button
              variant="secondary"
              onClick={() => downloadSheet(`Bảng điểm ${value.title}`, scoreSheet(value))}
            >
              Tải bảng Excel
            </Button>
          )}
        </>
      }
    >
      {rows.length === 0 ? (
        <p>Chưa ai ghi tên. Có người ghi tên là tên hiện ở đây.</p>
      ) : (
        <>
          <Board rows={rows} scoring={scoring} problems={problems} />
          <p className="text-sm text-muc-nhat">
            Bạn thấy tên thật. Học sinh thấy biệt danh nếu có, bạn nào ẩn mình thì chỉ hiện số báo
            danh.
          </p>
        </>
      )}
    </ListFrame>
  );
}

/** Đề khi đã có bài nộp: chỉ để xem. */
function FixedProblems({ contest: { problems, scoring } }: { contest: TeacherContest }) {
  return (
    <ol className="tq-ds">
      {problems.map((p, i) => (
        <li key={p.id} className="flex items-center gap-3">
          <span className="tq-chu-bai">{letter(i)}</span>
          <span className="min-w-0 flex-1 font-medium wrap-anywhere">{p.title}</span>
          {scoring === "ioi" && <span className="shrink-0">{p.points} điểm</span>}
        </li>
      ))}
    </ol>
  );
}

const EXTRA_MINUTES = [15, 30, 60];
const LENGTHS = [60, 90, 120, 180];

const options = <K extends string>(names: Record<K, string>) =>
  (Object.keys(names) as K[]).map((value) => ({ value, label: names[value] }));

function EditForm({ editor }: { editor: Editor }) {
  const { item, content, errors, edit, formProps } = editor;
  const { problems, scoring } = content;
  const { locked } = item;
  const total = problems.reduce((sum, p) => sum + (Number(p.points) || 0), 0);
  return (
    <>
      <SaveBar editor={editor} />
      <form
        {...formProps}
        className="mt-4 grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_25rem]"
      >
        <div className="grid min-w-0 gap-5">
          <Part title="Thông tin">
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
              hint="Hiện ở phần thể lệ, có thể bỏ trống. Cách tính điểm trang tự ghi."
              rows={2}
              maxLength={3000}
              className="tq-tu-gian"
              value={content.instructions}
              onChange={(e) => edit({ instructions: e.target.value })}
              error={errors.instructions}
            />
          </Part>
          <Part
            title="Đề thi"
            note={
              locked
                ? "Đã có bài nộp nên đề giữ nguyên."
                : problems.length === 0
                  ? "Lấy từ kho bài đang mở. Bài đầu là A, bài sau là B."
                  : `${problems.length} bài${scoring === "ioi" ? `, tổng ${total} điểm` : ""}. Bài lấy từ kho đang mở nên có thể em nào đó đã luyện rồi.`
            }
          >
            {locked ? (
              <FixedProblems contest={item} />
            ) : (
              <ProblemPicks
                problems={problems}
                errors={errors}
                pointed={scoring === "ioi"}
                initialPoints={100}
                mark={letter}
                onChange={(next) => edit({ problems: next })}
              />
            )}
          </Part>
        </div>
        <div className="grid min-w-0 gap-5">
          <TimePart editor={editor} />
          <AudiencePart editor={editor} />
          <Part title="Cách tính điểm" note={locked && "Đã có bài nộp nên không đổi được nữa."}>
            {locked ? (
              <p className="font-semibold">{SCORINGS[scoring].name}</p>
            ) : (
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
            )}
            <ul className="grid list-disc gap-1 pl-5 text-sm text-muc-nhat">
              {SCORINGS[scoring].rules.map((rule) => (
                <li key={rule}>{rule}</li>
              ))}
            </ul>
          </Part>
        </div>
      </form>
    </>
  );
}

function TimePart({ editor: { item, content, errors, edit } }: { editor: Editor }) {
  const { startsAt, endsAt } = content;
  const { locked, rated } = item;
  const live = item.status === "published";
  const note = rated
    ? "Kết quả đã tính vào rating nên giờ thi giữ nguyên. Muốn thi tiếp thì tạo contest mới."
    : `Giờ Việt Nam, mọi thí sinh chung một đồng hồ.${live ? " Đổi giờ thì các em nhận thông báo." : ""}`;
  const quick = live
    ? endsAt &&
      EXTRA_MINUTES.map((m) => ({ text: `Thêm ${m} phút`, endsAt: later(endsAt, m), on: false }))
    : startsAt &&
      LENGTHS.map((m) => {
        const to = later(startsAt, m);
        return { text: duration(m), endsAt: to, on: endsAt === to };
      });
  const valid = startsAt && endsAt && Date.parse(endsAt) > Date.parse(startsAt);
  return (
    <Part title="Thời gian" note={note}>
      <div className="grid gap-4 sm:max-xl:grid-cols-2">
        <MomentField
          name="startsAt"
          label="Bắt đầu"
          disabled={locked || rated}
          value={startsAt}
          onChange={(next) => edit({ startsAt: next })}
          error={errors.startsAt}
        />
        <MomentField
          name="endsAt"
          label="Kết thúc"
          disabled={rated}
          value={endsAt}
          onChange={(next) => edit({ endsAt: next })}
          error={errors.endsAt}
        />
      </div>
      {!rated && quick && (
        <div className="flex flex-wrap items-center gap-2">
          {quick.map(({ text, endsAt: to, on }) => (
            <Button
              key={text}
              variant="secondary"
              className="tq-nut-nho"
              aria-pressed={live ? undefined : on}
              onClick={() => edit({ endsAt: to })}
            >
              {text}
            </Button>
          ))}
        </div>
      )}
      {valid && !(quick && quick.some((q) => q.on)) && (
        <p>
          Thi trong <strong>{span(startsAt, endsAt)}</strong>.
        </p>
      )}
    </Part>
  );
}

function AudiencePart({ editor: { item, content, errors, edit } }: { editor: Editor }) {
  const { audience, classroomIds } = content;
  return (
    <Part title="Ai được thi">
      {item.canOpenPublic && (
        <Chips
          name="audience"
          legend="Ai được ghi tên"
          options={options<ContestAudience>({ public: "Mọi người", classes: "Lớp đã chọn" })}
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
            <ul className="grid gap-2 sm:max-xl:grid-cols-2">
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
      <Chips
        name="lateJoin"
        legend="Ghi tên tới lúc nào"
        options={[
          { value: "late", label: "Tới khi hết giờ" },
          { value: "early", label: "Chỉ trước giờ bắt đầu" },
        ]}
        value={(content.lateJoin ?? true) ? "late" : "early"}
        onChange={(v) => edit({ lateJoin: v === "late" })}
      />
      {(content.lateJoin ?? true) && (
        <p className="text-sm text-muc-nhat">Em vào trễ thì còn ít giờ hơn, không được bù.</p>
      )}
    </Part>
  );
}
