import {
  createContestInputSchema,
  fromLocalTime,
  type TeacherContestSummary,
} from "@thayquyt/contracts";
import { Button, Chips, TextField } from "@thayquyt/ui";
import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { z } from "zod";
import { CreateButton } from "../../../create-button.tsx";
import { Lamp } from "../../../lamp.tsx";
import { contestDesk, later } from "../../../lib/contests.ts";
import { duration } from "../../../lib/course-labels.ts";
import { useLoad } from "../../../lib/use-load.ts";
import { useSubmit } from "../../../lib/use-submit.ts";
import { ListFrame, useQuickFind } from "../../../list-frame.tsx";
import { LoadView } from "../../../load-view.tsx";
import { DeskHead } from "../../../page-head.tsx";
import { RowActions, RowButton, RowLink } from "../../../row-actions.tsx";
import { TaskFailure } from "../../../task.tsx";
import { FormFailure } from "../../account/parts.tsx";
import { examPhase } from "../../classes/parts.tsx";
import { When } from "../classes/when.tsx";
import { useCopy } from "../copy.tsx";
import { FirstOne } from "../first-one.tsx";

export function TeachContestsPage() {
  const { state, retry } = useLoad(contestDesk.list);
  const none = state.status === "ready" && state.data.length === 0;
  return (
    <>
      <title>Contest - ThayQuyt</title>
      <DeskHead
        title="Contest"
        lead="Thi code cùng giờ, bảng điểm hiện trực tiếp. Một contest mở được cho nhiều lớp."
        actions={!none && <CreateButton label="Contest mới">{() => <NewContest />}</CreateButton>}
      />
      {none ? (
        <FirstOne
          art="cup"
          steps={["Đặt tên và giờ thi", "Chọn bài trong kho", "Mở cho các lớp ghi tên"]}
        >
          <NewContest />
        </FirstOne>
      ) : (
        <LoadView state={state} retry={retry} what="danh sách contest">
          {(items) => <List items={items} />}
        </LoadView>
      )}
    </>
  );
}

const LENGTHS = [60, 90, 120, 180];
const newContestSchema = createContestInputSchema.extend({
  startsAt: z.string(),
  minutes: z.coerce.number(),
});

/** Đặt tên và giờ thi, phần còn lại soạn ở trang riêng. */
function NewContest() {
  const navigate = useNavigate();
  const { errors, failure, pending, onSubmit } = useSubmit({
    schema: newContestSchema,
    async send({ title, startsAt, minutes }) {
      const made = await contestDesk.create(title);
      const from = startsAt && fromLocalTime(startsAt);
      // Contest đã có rồi: giờ chưa lưu được thì đặt lại ở trang soạn, không tạo thêm cái nữa.
      if (from) {
        await contestDesk
          .save(made.id, { ...made, startsAt: from, endsAt: later(from, minutes) })
          .catch(() => null);
      }
      await navigate(`/soan/contest/${made.id}`);
    },
  });
  return (
    <form
      noValidate
      aria-label="Contest mới"
      className="grid gap-5"
      onSubmit={(e) => void onSubmit(e)}
    >
      <TextField
        name="title"
        label="Tên contest"
        placeholder="Đấu trường tháng 12"
        maxLength={120}
        error={errors.title}
      />
      <TextField
        name="startsAt"
        type="datetime-local"
        label="Bắt đầu"
        hint="Giờ Việt Nam. Chưa chốt thì để trống, đặt sau cũng được."
        error={errors.startsAt}
      />
      <Chips
        name="minutes"
        legend="Thi trong"
        options={LENGTHS.map((m) => ({ value: String(m), label: duration(m) }))}
        defaultValue="120"
      />
      {failure && <FormFailure>{failure.message}</FormFailure>}
      <div>
        <Button type="submit" disabled={pending}>
          {pending ? "Đang tạo" : "Tạo và chọn bài"}
        </Button>
      </div>
    </form>
  );
}

const COLUMNS =
  "md:grid-cols-[minmax(0,1fr)_9rem_20.5rem] 2xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1.2fr)_4rem_5rem_9rem_20.5rem]";

const PHASES = {
  open: { den: "xanh", text: "Đang diễn ra" },
  soon: { den: "vang", text: "Sắp tới" },
  draft: { den: undefined, text: "Đang soạn" },
  over: { den: undefined, text: "Đã kết thúc" },
} as const;
type Phase = keyof typeof PHASES;
const ORDER = Object.keys(PHASES) as Phase[];

function phaseOf(contest: TeacherContestSummary, now: number): Phase {
  if (contest.status !== "published") return "draft";
  const phase = examPhase(contest, now);
  return phase === "unset" ? "draft" : phase;
}

function PhaseTabs({ phases, wanted }: { phases: Phase[]; wanted: string | null }) {
  const tab = (phase: Phase | null, label: string, count: number) => (
    <Link
      key={label}
      to={phase ? `?trang-thai=${phase}` : "?"}
      replace
      preventScrollReset
      aria-current={phase === wanted ? "true" : undefined}
      className="tq-muc-loc"
    >
      {label}
      <span className="tq-so-muc">{count}</span>
    </Link>
  );
  return (
    <nav aria-label="Trạng thái" className="tq-loc-nhanh">
      {tab(null, "Tất cả", phases.length)}
      {ORDER.filter((p) => phases.includes(p)).map((p) =>
        tab(p, PHASES[p].text, phases.filter((x) => x === p).length),
      )}
    </nav>
  );
}

function List({ items }: { items: TeacherContestSummary[] }) {
  const { found, box } = useQuickFind(items);
  const { busy, failure, copy } = useCopy();
  const [now] = useState(() => Date.now());
  const asked = useSearchParams()[0].get("trang-thai");
  const phases = items.map((c) => phaseOf(c, now));
  const wanted = phases.find((p) => p === asked) ?? null;
  // Việc cần để ý đứng trước: đang diễn ra, sắp tới, đang soạn, rồi mới tới cái đã xong.
  const shown = found
    .map((contest) => ({ contest, phase: phaseOf(contest, now) }))
    .filter(({ phase }) => !wanted || phase === wanted)
    .toSorted((a, b) => ORDER.indexOf(a.phase) - ORDER.indexOf(b.phase));
  return (
    <ListFrame tabs={<PhaseTabs phases={phases} wanted={wanted} />} tools={box}>
      <TaskFailure failure={failure} />
      {shown.length === 0 && <p>Không có contest nào khớp.</p>}
      <ul className="tq-ds" hidden={shown.length === 0}>
        <li aria-hidden="true" className={`tq-dau-bang grid gap-x-6 max-2xl:hidden ${COLUMNS}`}>
          <span>Contest</span>
          <span>Thời gian</span>
          <span className="text-right">Bài</span>
          <span className="text-right">Thí sinh</span>
          <span>Trạng thái</span>
          <span>Thao tác</span>
        </li>
        {shown.map(({ contest: c, phase }) => {
          const edit = `/soan/contest/${c.id}?muc=noi-dung`;
          const scores = `/soan/contest/${c.id}`;
          return (
            <li key={c.id} className={`grid items-center gap-x-6 gap-y-1.5 ${COLUMNS}`}>
              <div className="min-w-0">
                <Link
                  to={phase === "draft" ? edit : scores}
                  className="tq-phu-dong font-semibold wrap-anywhere"
                >
                  {c.title}
                </Link>
                <p className="text-sm text-muc-nhat">
                  {c.audience === "public"
                    ? "Mở cho mọi người"
                    : c.classroomCount > 0
                      ? `Cho ${c.classroomCount} lớp`
                      : "Chưa chọn lớp"}
                  <span className="2xl:hidden">
                    , {c.problemCount} bài, {c.participantCount} thí sinh
                  </span>
                </p>
              </div>
              <div className="max-2xl:order-last max-2xl:col-span-full">
                <When startsAt={c.startsAt} endsAt={c.endsAt} />
              </div>
              <span className="text-right tabular-nums max-2xl:hidden">{c.problemCount}</span>
              <span className="text-right tabular-nums max-2xl:hidden">{c.participantCount}</span>
              <Lamp den={PHASES[phase].den}>{PHASES[phase].text}</Lamp>
              <RowActions>
                {phase !== "draft" && (
                  <RowLink to={scores} icon="trophy" about={c.title}>
                    Bảng điểm
                  </RowLink>
                )}
                <RowLink to={edit} icon="edit" about={c.title}>
                  {phase === "draft" ? "Soạn" : "Sửa"}
                </RowLink>
                <RowButton
                  icon="copy"
                  about={c.title}
                  disabled={busy}
                  onClick={() =>
                    void copy(async () => {
                      const made = await contestDesk.copy(c.id);
                      return {
                        to: `/soan/contest/${made.id}`,
                        had: c.problemCount,
                        has: made.problems.length,
                      };
                    })
                  }
                >
                  Nhân bản
                </RowButton>
              </RowActions>
            </li>
          );
        })}
      </ul>
    </ListFrame>
  );
}
