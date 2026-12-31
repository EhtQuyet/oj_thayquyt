import { type QuestionReport, type QuestionStat } from "@thayquyt/contracts";
import { Button, Icon, TextField } from "@thayquyt/ui";
import { useCallback, useState } from "react";
import { useNavigate } from "react-router";
import { FormulaText } from "../../../formula-text.tsx";
import { QUESTION_TYPES } from "../../../lib/class-labels.ts";
import { classDesk, type QuestionsOf } from "../../../lib/classes.ts";
import { useLoad } from "../../../lib/use-load.ts";
import { ListFrame } from "../../../list-frame.tsx";
import { LoadView } from "../../../load-view.tsx";
import { TaskFailure, useTask } from "../../../task.tsx";

/** Dưới mức này thì câu được chọn sẵn vào bài ôn. */
const WEAK = 60;
const TITLE_MAX = 120;

/** Cả lớp làm từng câu thế nào, câu sai nhiều đứng trước, và gom câu hay sai thành bài ôn. */
export function QuestionReportPane({
  kind,
  id,
  title,
}: {
  kind: QuestionsOf;
  id: string;
  title: string;
}) {
  const load = useCallback(() => classDesk.questionReport(kind, id), [kind, id]);
  const { state, retry } = useLoad(load);
  return (
    <LoadView state={state} retry={retry} what="kết quả từng câu">
      {(report) => (
        <View
          report={report}
          title={title}
          create={async (name, questionIds) =>
            (await classDesk.reviewQuiz(kind, id, { title: name, questionIds })).id
          }
        />
      )}
    </LoadView>
  );
}

function View({
  report: { sets, images },
  title,
  create,
}: {
  report: QuestionReport;
  title: string;
  create: (title: string, questionIds: string[]) => Promise<string>;
}) {
  const [picked, setPicked] = useState(
    () =>
      new Set(
        sets.flatMap((s) => s.questions.filter((q) => q.percent < WEAK).map((q) => q.question.id)),
      ),
  );
  const [ordered, setOrdered] = useState(false);
  if (sets.every((s) => s.questions.length === 0)) {
    return (
      <p className="tq-khung mt-4 p-5">
        Chưa em nào nộp phần câu hỏi. Có bài nộp thì ở đây hiện câu nào cả lớp hay sai.
      </p>
    );
  }
  const toggle = (id: string) =>
    setPicked((old) => {
      const next = new Set(old);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  return (
    <>
      <ReviewForm title={title} questionIds={[...picked]} create={create} />
      {sets.map((set) => (
        <ListFrame
          key={set.id}
          title={sets.length > 1 ? set.title : "Từng câu hỏi"}
          tools={
            <Button variant="secondary" onClick={() => setOrdered(!ordered)}>
              {ordered ? "Xếp câu sai nhiều trước" : "Xếp theo thứ tự đề"}
            </Button>
          }
        >
          <p className="text-sm text-muc-nhat">
            {set.taken} trên {set.members} em đã nộp. Em làm nhiều lượt thì tính lượt nộp đầu tiên.
            Số câu là số trên đề gốc.
          </p>
          {set.questions.length > 0 && (
            <ul className="tq-ds">
              {set.questions
                .map((stat, i) => ({ stat, number: i + 1 }))
                .sort((a, b) => (ordered ? 0 : a.stat.percent - b.stat.percent))
                .map(({ stat, number }) => (
                  <Row
                    key={stat.question.id}
                    stat={stat}
                    number={number}
                    image={images[stat.question.image?.fileId ?? ""]}
                    picked={picked.has(stat.question.id)}
                    onPick={() => toggle(stat.question.id)}
                  />
                ))}
            </ul>
          )}
        </ListFrame>
      ))}
    </>
  );
}

function ReviewForm({
  title,
  questionIds,
  create,
}: {
  title: string;
  questionIds: string[];
  create: (title: string, questionIds: string[]) => Promise<string>;
}) {
  const [name, setName] = useState(`Ôn lại: ${title}`.slice(0, TITLE_MAX));
  const { busy, failure, run } = useTask();
  const navigate = useNavigate();
  const count = questionIds.length;
  return (
    <form
      noValidate
      aria-label="Tạo bài ôn"
      className="tq-khung mt-4 px-4 py-4 sm:px-5"
      onSubmit={(e) => {
        e.preventDefault();
        void run(async () => navigate(`/soan/trac-nghiem/${await create(name, questionIds)}`));
      }}
    >
      <h2 className="text-lg">Tạo bài ôn từ câu hay sai</h2>
      <p className="mt-0.5 text-sm text-muc-nhat">
        Câu cả lớp được dưới {WEAK}% điểm đã chọn sẵn, đánh dấu ở danh sách để thêm hoặc bớt. Bài ôn
        là một bộ trắc nghiệm mới, xem lại rồi giao cho lớp như mọi bộ khác.
      </p>
      <div className="mt-3 flex flex-wrap items-end gap-3">
        <div className="min-w-0 flex-1 basis-64 sm:max-w-md">
          <TextField
            name="ten-bai-on"
            label="Tên bài ôn"
            maxLength={TITLE_MAX}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </div>
        <Button type="submit" disabled={busy || count === 0 || name.trim() === ""}>
          {busy ? "Đang tạo" : count === 0 ? "Chọn câu để tạo" : `Tạo bài ôn ${count} câu`}
        </Button>
      </div>
      <TaskFailure failure={failure} />
    </form>
  );
}

const level = (percent: number) => (percent < 50 ? "thap" : percent >= 80 ? "cao" : undefined);

function Row({
  stat,
  number,
  image,
  picked,
  onPick,
}: {
  stat: QuestionStat;
  number: number;
  image?: string;
  picked: boolean;
  onPick: () => void;
}) {
  const { question: q, seen, right, percent } = stat;
  const essay = q.type === "essay";
  return (
    <li className="flex items-start gap-x-2 sm:gap-x-3">
      <label className="-ml-2 grid size-11 shrink-0 cursor-pointer place-items-center">
        <input
          type="checkbox"
          className="size-5 accent-chinh"
          aria-label={`Đưa câu ${number} vào bài ôn`}
          checked={picked}
          onChange={onPick}
        />
      </label>
      <details className="tq-mo-cau min-w-0 flex-1">
        <summary className="grid min-h-11 cursor-pointer items-center gap-x-6 gap-y-1.5 md:grid-cols-[minmax(0,1fr)_13rem_1.25rem]">
          <span className="min-w-0">
            <span className="line-clamp-2 wrap-anywhere">
              <strong className="font-semibold">Câu {number}.</strong>{" "}
              <FormulaText>{q.prompt}</FormulaText>
            </span>
            {q.topic && <span className="block text-sm text-muc-nhat">{q.topic}</span>}
          </span>
          <span className="text-sm">
            <span className="flex justify-between gap-3">
              <span>{essay ? `Đã chấm ${seen} em` : `${right} trên ${seen} em đúng`}</span>
              <span className="font-semibold tabular-nums">{percent}%</span>
            </span>
            <span aria-hidden="true" className="tq-thanh mt-1 block" data-muc-diem={level(percent)}>
              <span style={{ width: `${percent}%` }} />
            </span>
          </span>
          <span className="tq-mui max-md:hidden">
            <Icon name="open" />
          </span>
        </summary>
        <Detail stat={stat} image={image} />
      </details>
    </li>
  );
}

function Detail({ stat, image }: { stat: QuestionStat; image?: string }) {
  const { question: q, seen, blank, picks, written, missed } = stat;
  const statements = q.type === "statements";
  // Tự luận và xếp thứ tự thì không đếm từng lựa chọn được.
  const counted = q.type !== "order" && q.type !== "essay";
  return (
    <div className="grid gap-3 pt-3 pb-1 md:pr-11">
      {image && (
        <img
          src={image}
          alt={q.image?.alt ?? ""}
          loading="lazy"
          className="max-h-48 max-w-full justify-self-start rounded-md border border-ke"
        />
      )}
      {q.code && (
        <pre className="font-ma overflow-x-auto rounded-md border border-ke px-3 py-2 text-sm">
          {q.code}
        </pre>
      )}
      {counted && q.options.length > 0 && (
        <ul className="grid gap-2.5">
          {q.options.map((o, i) => {
            const count = picks[o.id] ?? 0;
            return (
              <li
                key={o.id}
                className="grid items-center gap-x-6 gap-y-1 md:grid-cols-[minmax(0,1fr)_13rem]"
              >
                <span
                  className={`flex gap-2 wrap-anywhere ${!statements && o.correct ? "font-semibold text-la" : ""}`}
                >
                  <span className="shrink-0">
                    {statements ? `${"abcd"[i] ?? ""})` : `${"ABCDEFGH"[i] ?? ""}.`}
                  </span>
                  <span className="min-w-0">
                    <FormulaText>{o.text}</FormulaText>
                    {o.pair ? (
                      <>
                        {" nối với "}
                        <FormulaText>{o.pair.text}</FormulaText>
                      </>
                    ) : statements ? (
                      o.correct ? (
                        " (Đúng)"
                      ) : (
                        " (Sai)"
                      )
                    ) : (
                      o.correct && " (đáp án)"
                    )}
                  </span>
                </span>
                <span className="text-sm">
                  {count} em {statements ? "xét đúng ý này" : o.pair ? "nối đúng" : "chọn"}
                  <span
                    aria-hidden="true"
                    className="tq-thanh mt-1 block"
                    data-muc-diem={statements || o.correct ? "cao" : undefined}
                  >
                    <span style={{ width: `${seen > 0 ? (count / seen) * 100 : 0}%` }} />
                  </span>
                </span>
              </li>
            );
          })}
        </ul>
      )}
      {q.accepted.length > 0 && (
        <p className="font-semibold text-la wrap-anywhere">
          Đáp án: {q.accepted.join(q.type === "fill" ? "; " : " hoặc ")}
        </p>
      )}
      {written.length > 0 && (
        <p className="wrap-anywhere">
          Các em viết sai: {written.map((w) => `"${w.text}" (${w.count} em)`).join(", ")}
        </p>
      )}
      <p className="text-sm text-muc-nhat wrap-anywhere">
        {QUESTION_TYPES[q.type]}.{blank > 0 && ` ${blank} em bỏ trống.`}
        {missed.length > 0 && ` Chưa đúng: ${missed.join(", ")}.`}
      </p>
    </div>
  );
}
