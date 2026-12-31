import {
  type ClassMastery,
  type Mastery,
  MASTERY,
  type MasteryState,
  type MasteryTopic,
  type Strand,
  type Subject,
} from "@thayquyt/contracts";
import { Button, VERDICTS } from "@thayquyt/ui";
import { useCallback } from "react";
import { useNavigate } from "react-router";
import { Empty } from "../../empty.tsx";
import { library } from "../../lib/library.ts";
import { quizPath, subjectName } from "../../lib/subjects.ts";
import { useLoad } from "../../lib/use-load.ts";
import { ListFrame } from "../../list-frame.tsx";
import { LoadView } from "../../load-view.tsx";
import { PageHead } from "../../page-head.tsx";
import { RowActions, RowButton } from "../../row-actions.tsx";
import { GradeTabs, useGrade } from "../../subject-fields.tsx";
import { TaskFailure, useTask } from "../../task.tsx";

const STATES: Record<MasteryState, string> = {
  strong: "Vững",
  growing: "Đang lên",
  weak: "Cần ôn",
  new: "Chưa làm",
};
const STRANDS: { id: Strand | null; title: string }[] = [
  { id: "number", title: "Số và Đại số" },
  { id: "geometry", title: "Hình học và Đo lường" },
  { id: "data", title: "Thống kê và Xác suất" },
  { id: null, title: "Chủ đề khác" },
];
/** Chia theo mạch kiến thức, bỏ mạch trống. Môn chưa có mạch thì chỉ còn một nhóm. */
const byStrand = <T extends { strand: Strand | null }>(topics: T[]) => {
  const groups = STRANDS.map(({ id, title }) => ({
    title,
    topics: topics.filter((t) => t.strand === id),
  })).filter((g) => g.topics.length > 0);
  return groups.length === 1 && topics[0]?.strand === null
    ? [{ title: "Các chủ đề", topics }]
    : groups;
};

/** Bài nên làm tiếp: chỗ yếu trước, rồi chỗ đang lên, rồi chỗ chưa thử. */
const nextTopic = (topics: MasteryTopic[]) =>
  (["weak", "growing", "new"] as const)
    .map((state) => topics.find((t) => t.state === state && t.practice.length > 0))
    .find(Boolean);

/** Bản đồ kiến thức của một học sinh theo lớp và mạch. */
export function MasteryPage({ subject }: { subject: Subject }) {
  const grade = useGrade();
  const load = useCallback(() => library.mastery(subject, grade), [subject, grade]);
  const { state, retry } = useLoad(load);
  return (
    <>
      <title>{`Bản đồ kiến thức ${subjectName(subject)} - ThayQuyt`}</title>
      <PageHead
        icon="target"
        title="Bản đồ kiến thức"
        back={{ to: quizPath(subject), label: "Các bài luyện" }}
        lead={`Môn ${subjectName(subject)}: chủ đề nào em đã vững, chủ đề nào nên ôn thêm.`}
      />
      <LoadView state={state} retry={retry} what="bản đồ kiến thức">
        {(map) => <Map map={map} subject={subject} />}
      </LoadView>
    </>
  );
}

function Map({ map: { grade, grades, topics }, subject }: { map: Mastery; subject: Subject }) {
  const navigate = useNavigate();
  const { busy, failure, run } = useTask();
  const start = (quizId: string) =>
    void run(async () => navigate(`/lam-bai/${await library.start(quizId)}`));
  if (topics.length === 0) {
    return (
      <div className="mt-5">
        <Empty image={VERDICTS.WRONG_ANSWER.image}>
          <p>Môn {subjectName(subject)} chưa có bài luyện nào chia theo chủ đề.</p>
        </Empty>
      </div>
    );
  }
  const next = nextTopic(topics);
  const first = next?.practice[0];
  // Chủ đề chưa có bài và em chưa đụng tới thì gom xuống cuối, không chiếm chỗ của thứ làm được.
  const waiting = topics.filter((t) => t.count === 0 && t.practice.length === 0);
  const ready = topics.filter((t) => !waiting.includes(t));
  return (
    <>
      <TaskFailure failure={failure} />
      <ListFrame
        tabs={<GradeTabs items={grades.map((g) => ({ grade: g }))} wanted={grade} all={false} />}
      >
        <div className="tq-ban-do-dau">
          <Overview topics={topics} />
          {next && first && (
            <section aria-label="Nên làm tiếp" className="tq-ban-do-tiep">
              <div className="min-w-0 flex-1 basis-52">
                <p className="text-sm text-muc-nhat">Nên làm tiếp</p>
                <h2 className="text-lg wrap-anywhere">{next.name}</h2>
                <p className="text-sm text-muc-nhat">
                  {next.state === "new" ? "Em chưa làm chủ đề này. " : ""}
                  Bài &quot;{first.title}&quot; có {first.questions} câu.
                </p>
              </div>
              <Button disabled={busy} onClick={() => start(first.id)}>
                Làm bài này
              </Button>
            </section>
          )}
        </div>
      </ListFrame>
      {byStrand(ready).map((group) => (
        <StrandGroup key={group.title} {...group} busy={busy} onStart={start} />
      ))}
      {waiting.length > 0 && (
        <section className="mt-7">
          <h2 className="text-lg">Chưa có bài luyện</h2>
          <p className="mt-1 text-muc-nhat">{waiting.map((t) => t.name).join("; ")}.</p>
        </section>
      )}
      <p className="mt-7 text-sm text-muc-nhat">
        Tính theo lần làm sau cùng của mỗi câu. Vững là từ {MASTERY.strong}% với ít nhất{" "}
        {MASTERY.needs} câu, dưới {MASTERY.weak}% là cần ôn. Chỉ em xem được bảng này.
      </p>
    </>
  );
}

const ORDER: MasteryState[] = ["strong", "growing", "weak", "new"];

/** Cả lớp học trong một dải: mỗi vạch là một chủ đề. */
function Overview({ topics }: { topics: MasteryTopic[] }) {
  const count = (state: MasteryState) => topics.filter((t) => t.state === state).length;
  return (
    <section aria-label="Tổng quan">
      <h2 className="text-xl">
        Em đã vững {count("strong")} trên {topics.length} chủ đề
      </h2>
      <div aria-hidden="true" className="tq-ban-do-dai">
        {ORDER.flatMap((state) =>
          Array.from({ length: count(state) }, (_, i) => (
            <span key={`${state}-${i}`} data-vung={state} />
          )),
        )}
      </div>
      <ul className="flex flex-wrap gap-x-5 gap-y-1 text-sm">
        {ORDER.map((state) => (
          <li key={state} className="tq-ban-do-chu" data-vung={state}>
            {STATES[state]}: <b>{count(state)}</b>
          </li>
        ))}
      </ul>
    </section>
  );
}

function StrandGroup({
  title,
  topics,
  busy,
  onStart,
}: {
  title: string;
  topics: MasteryTopic[];
  busy: boolean;
  onStart: (quizId: string) => void;
}) {
  return (
    <section className="mt-7">
      <h2 className="text-xl">{title}</h2>
      <ul className="tq-ban-do">
        {topics.map((t) => (
          <Topic key={t.name} topic={t} busy={busy} onStart={onStart} />
        ))}
      </ul>
    </section>
  );
}

function Topic({
  topic: { name, state, count, percent, practice },
  busy,
  onStart,
}: {
  topic: MasteryTopic;
  busy: boolean;
  onStart: (quizId: string) => void;
}) {
  const [first] = practice;
  return (
    <li data-vung={state}>
      <svg aria-hidden="true" viewBox="0 0 80 80" className="tq-vong" width="60" height="60">
        <circle cx="40" cy="40" r="34" pathLength="100" />
        {percent > 0 && (
          <circle cx="40" cy="40" r="34" pathLength="100" strokeDasharray={`${percent} 100`} />
        )}
        <text x="40" y="47">
          {count > 0 ? `${percent}%` : "Mới"}
        </text>
      </svg>
      <div className="min-w-0 flex-1">
        <h3 className="text-base wrap-anywhere">{name}</h3>
        <p className="text-sm text-muc-nhat">
          <span className="tq-ban-do-muc">{STATES[state]}</span>
          {count > 0 ? `, đã làm ${count} câu` : first ? `, có ${first.questions} câu` : ""}
        </p>
      </div>
      {first && (
        <RowActions>
          <RowButton about={name} disabled={busy} onClick={() => onStart(first.id)}>
            {count > 0 ? "Luyện lại" : "Luyện tập"}
          </RowButton>
        </RowActions>
      )}
    </li>
  );
}

const Bar = ({ percent }: { percent: number }) => (
  <span
    aria-hidden="true"
    className="tq-thanh mt-1 block"
    data-muc-diem={percent < MASTERY.weak ? "thap" : percent >= MASTERY.strong ? "cao" : undefined}
  >
    <span style={{ width: `${percent}%` }} />
  </span>
);

/** Cả lớp theo chủ đề, cho giáo viên: chủ đề yếu nhất đứng trước trong từng mạch. */
export function ClassMasteryList({ map: { members, topics } }: { map: ClassMastery }) {
  return (
    <ListFrame title="Theo chủ đề">
      {topics.length === 0 ? (
        <p>
          Chưa có gì để tính. Câu hỏi có ghi chủ đề và đã có em nộp thì ở đây hiện cả lớp vững chỗ
          nào, hổng chỗ nào.
        </p>
      ) : (
        <>
          <div className="grid gap-7">
            {byStrand(topics).map((group) => (
              <section key={group.title}>
                <h3 className="mb-2 px-5 text-lg">{group.title}</h3>
                <ul className="tq-ds">
                  {[...group.topics]
                    .sort((a, b) => a.percent - b.percent)
                    .map((t) => (
                      <li
                        key={t.name}
                        className="grid items-start gap-x-6 gap-y-2 md:grid-cols-[minmax(0,1fr)_12rem_minmax(0,1fr)]"
                      >
                        <span className="font-semibold wrap-anywhere">{t.name}</span>
                        <span className="block text-sm">
                          <span className="flex justify-between gap-3">
                            <span className="text-muc-nhat">
                              {t.tried} trên {members} em đã làm
                            </span>
                            <span className="font-semibold tabular-nums">{t.percent}%</span>
                          </span>
                          <Bar percent={t.percent} />
                        </span>
                        <span className="wrap-anywhere">
                          {t.weak.length === 0
                            ? t.strong > 0
                              ? `${t.strong} em đã vững.`
                              : "Chưa em nào cần ôn."
                            : `Cần ôn: ${t.weak.map((w) => w.name).join(", ")}.`}
                        </span>
                      </li>
                    ))}
                </ul>
              </section>
            ))}
          </div>
          <p className="text-sm text-muc-nhat">
            Chỉ tính bài giao và kỳ thi của lớp này, không tính bài em tự luyện. Em cần ôn là em
            được dưới {MASTERY.weak}% ở chủ đề đó.
          </p>
        </>
      )}
    </ListFrame>
  );
}
