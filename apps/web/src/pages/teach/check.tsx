import {
  type CheckedQuestion,
  type CheckKind,
  isVaried,
  type Question,
  type QuestionCheck,
  questionSchema,
  randomFrom,
  tryVariant,
} from "@thayquyt/contracts";
import { ActionIcon, Button, Dialog, useConfirm } from "@thayquyt/ui";
import { type SubmitEvent, useCallback, useRef, useState } from "react";
import { Link, useParams } from "react-router";
import { FormulaText } from "../../formula-text.tsx";
import { fieldErrors } from "../../lib/api.ts";
import { LEVELS } from "../../lib/class-labels.ts";
import { checkDesk, classDesk } from "../../lib/classes.ts";
import { journeyDesk } from "../../lib/library.ts";
import { subjectLine } from "../../lib/subjects.ts";
import { useLoad } from "../../lib/use-load.ts";
import { LoadView } from "../../load-view.tsx";
import { NotHere } from "../../not-here.tsx";
import { DeskHead } from "../../page-head.tsx";
import { ActionLink } from "../../primary-link.tsx";
import { TaskFailure, useTask } from "../../task.tsx";
import { QuestionFull } from "./classes/question-full.tsx";
import { type DraftQuestion, QuestionFields } from "./classes/questions.tsx";
import { ShareLamp, usePublisher } from "./share.tsx";
import type { Errors } from "./use-editor.tsx";

const KINDS: Record<string, { kind: CheckKind; list: string; label: string }> = {
  "hanh-trinh": { kind: "journey", list: "/soan/hanh-trinh", label: "Hành trình" },
  "trac-nghiem": { kind: "quiz", list: "/soan/trac-nghiem", label: "Trắc nghiệm" },
};

/** Duyệt nhanh: đọc từng câu kèm đáp án, bấm Đạt hoặc sửa ngay, hết thì mở cho học sinh. */
export function CheckPage() {
  const { loai = "", id = "" } = useParams();
  const of = KINDS[loai];
  const kind = of?.kind;
  const load = useCallback(async () => (kind ? checkDesk.read(kind, id) : null), [kind, id]);
  const { state, retry } = useLoad(load);
  return (
    <LoadView page state={state} retry={retry} what="các câu hỏi">
      {(check) =>
        check && of ? (
          <Desk key={check.id} initial={check} back={{ to: of.list, label: of.label }} />
        ) : (
          <NotHere title="Không có nội dung này">
            Có thể nội dung của người khác hoặc đã bị xoá. <Link to="/soan">Về khu soạn</Link>
          </NotHere>
        )
      }
    </LoadView>
  );
}

type Row = CheckedQuestion & { quizId: string; group: string; number: number; of: number };
const rowsOf = ({ groups }: QuestionCheck): Row[] =>
  groups.flatMap(({ quizId, title, questions }) =>
    questions.map((q, i) => ({
      ...q,
      quizId,
      group: title,
      number: i + 1,
      of: questions.length,
    })),
  );
const keyOf = (row: Row) => `${row.quizId}:${row.question.id}`;
/** Câu chưa đọc tiếp theo tính từ `from`, hết thì vòng lại từ đầu. */
const nextUnread = (rows: Row[], from: number) => {
  const order = rows.map((_, i) => (from + 1 + i) % rows.length);
  return order.find((i) => !rows[i]?.checked);
};

function Desk({ initial, back }: { initial: QuestionCheck; back: { to: string; label: string } }) {
  const [check, setCheck] = useState(initial);
  const rows = rowsOf(check);
  const [at, setAt] = useState(() => nextUnread(rows, -1) ?? 0);
  const [fixing, setFixing] = useState(false);
  const { busy, failure, run } = useTask();
  const publisher = usePublisher();
  const card = useRef<HTMLElement>(null);
  const progress = useRef<HTMLParagraphElement>(null);
  const row = rows[at];
  const left = rows.filter((r) => !r.checked).length;
  const journey = check.kind === "journey";
  const editor = `${back.to}/${check.id}`;

  /** Thay một câu vừa lưu, trả lại danh sách mới. */
  const put = (old: Row, saved: CheckedQuestion) => {
    const next = {
      ...check,
      groups: check.groups.map((g) =>
        g.quizId === old.quizId
          ? {
              ...g,
              questions: g.questions.map((q) => (q.question.id === old.question.id ? saved : q)),
            }
          : g,
      ),
    };
    setCheck(next);
    return rowsOf(next);
  };
  const go = (to: number) => {
    setAt(to);
    // Câu dài thì trang đang cuộn xuống dưới; câu mới phải bắt đầu từ đề.
    if ((card.current?.getBoundingClientRect().top ?? 0) < 0) {
      card.current?.scrollIntoView({ block: "start" });
    }
  };
  const mark = (checked: boolean) =>
    row &&
    run(async () => {
      const { quizId, stamp, question } = row;
      const saved = await checkDesk.mark({ quizId, questionId: question.id, stamp, checked });
      const now = put(row, saved);
      if (!checked) return;
      const next = nextUnread(now, at);
      if (next !== undefined) return go(next);
      // Hết câu: đưa con trỏ về dòng tiến độ, để lỡ bấm Enter thêm lần nữa cũng không đổi gì.
      progress.current?.focus();
    });
  const open = () =>
    run(async () => {
      const { share } = await (journey
        ? journeyDesk.share(check.id, "open")
        : classDesk.shareQuiz(check.id, "open"));
      setCheck({ ...check, share });
    });

  return (
    <>
      <title>{`${check.title} - Duyệt câu hỏi`}</title>
      <DeskHead
        icon={journey ? "signpost" : "quiz"}
        title={`Duyệt câu hỏi: ${check.title}`}
        back={back}
        lead={`${subjectLine(check)}${check.own ? "" : `. ${check.author} soạn`}`}
        actions={
          <>
            <ShareLamp share={check.share} />
            <ActionLink icon="edit" to={editor}>
              Trang soạn
            </ActionLink>
          </>
        }
      >
        {rows.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-3 border-t border-ke pt-3">
            <div className="min-w-0 flex-1 basis-60">
              <p ref={progress} tabIndex={-1} role="status" className="mb-1.5">
                {left === 0
                  ? `Đã đọc hết ${rows.length} câu.`
                  : `Đã đạt ${rows.length - left} trên ${rows.length} câu.`}
              </p>
              <div aria-hidden="true" className="tq-ti-le">
                <span style={{ width: `${((rows.length - left) / rows.length) * 100}%` }} />
              </div>
            </div>
            {check.share !== "open" && (publisher || check.share === "private") && (
              <Button
                icon="check"
                variant={left === 0 ? "primary" : "secondary"}
                disabled={busy || left > 0 || check.missing.length > 0}
                title={left > 0 ? "Đọc hết các câu rồi mới mở được" : undefined}
                onClick={() => void open()}
              >
                {publisher ? "Mở cho học sinh" : "Gửi duyệt"}
              </Button>
            )}
          </div>
        )}
        {check.missing.length > 0 && (
          <p className="mt-3">
            Còn thiếu trước khi mở: {check.missing.join("; ")}. Bổ sung ở trang soạn.
          </p>
        )}
        <TaskFailure failure={failure} />
      </DeskHead>
      {!row ? (
        <p className="tq-khung mt-5 px-5 py-4">Chưa có câu hỏi nào để đọc.</p>
      ) : (
        <div className="tq-hai-cot">
          <article ref={card} className="tq-khung tq-duyet" aria-labelledby="cau-dang-doc">
            <header>
              <h2 id="cau-dang-doc" className="min-w-0 flex-1 text-lg wrap-anywhere">
                {journey ? `${row.group}, câu` : "Câu"} {row.number} trên {row.of}
              </h2>
              {row.checked && (
                <span className="flex items-center gap-1.5 font-semibold text-la">
                  <ActionIcon name="check" />
                  Đã đạt
                </span>
              )}
            </header>
            <Reading key={`${keyOf(row)}${row.stamp}`} row={row} images={check.images} />
            <footer>
              {/* Không khoá nút lúc đang lưu: khoá là mất con trỏ, hết bấm Enter liền tay được. */}
              {row.checked ? (
                <Button variant="secondary" disabled={busy} onClick={() => void mark(false)}>
                  Bỏ dấu đạt
                </Button>
              ) : (
                <Button key="dat" aria-busy={busy} onClick={() => void mark(true)}>
                  Đạt, câu tiếp
                </Button>
              )}
              <Button
                icon="edit"
                variant="secondary"
                aria-haspopup="dialog"
                disabled={busy}
                onClick={() => setFixing(true)}
              >
                Sửa câu này
              </Button>
              <span className="flex flex-wrap gap-3 sm:ml-auto">
                <Button variant="secondary" disabled={at === 0} onClick={() => go(at - 1)}>
                  Câu trước
                </Button>
                <Button
                  variant="secondary"
                  disabled={at === rows.length - 1}
                  onClick={() => go(at + 1)}
                >
                  Câu sau
                </Button>
              </span>
            </footer>
          </article>
          <aside aria-label="Các câu">
            <div className="tq-khung grid gap-5 p-5">
              {check.groups.map(({ quizId, title }) => (
                <section key={quizId} aria-label={title}>
                  {journey && <h3 className="mb-2 font-semibold wrap-anywhere">{title}</h3>}
                  <ol className="tq-luoi-cau">
                    {rows.map(
                      (r, i) =>
                        r.quizId === quizId && (
                          <li key={keyOf(r)}>
                            <button
                              type="button"
                              className="tq-so-cau cursor-pointer"
                              data-ket={r.checked ? "right" : undefined}
                              aria-current={i === at ? "true" : undefined}
                              onClick={() => go(i)}
                            >
                              <span className="sr-only">Câu </span>
                              {r.number}
                              {r.checked && <span className="sr-only">, đã đạt</span>}
                            </button>
                          </li>
                        ),
                    )}
                  </ol>
                </section>
              ))}
              <p className="text-sm text-muc-nhat">
                Ô xanh là câu đã đạt. Câu bị sửa sau khi đạt thì phải đọc lại.
              </p>
            </div>
          </aside>
          {fixing && (
            <FixDialog
              row={row}
              check={check}
              onClose={() => setFixing(false)}
              onSaved={(saved, images) => {
                put(row, saved);
                setCheck((now) => ({ ...now, images: { ...now.images, ...images } }));
                setFixing(false);
              }}
            />
          )}
        </div>
      )}
    </>
  );
}

/** Đề, đáp án, lời giải và gợi ý của một câu. Câu đổi số thì hiện bằng một bộ số thật. */
function Reading({ row: { question }, images }: { row: Row; images: QuestionCheck["images"] }) {
  const [seed, setSeed] = useState(0);
  const varied = isVaried(question);
  const made = varied ? tryVariant(question, randomFrom(`${question.id}:${seed}`)) : null;
  const shown: Question = made?.ok ? made.question : question;
  const { explanation, hints = [], topic, level, image } = shown;
  return (
    <div className="grid content-start gap-4 p-5">
      <QuestionFull
        question={shown}
        image={image && images[image.fileId]}
        more={[topic, level && LEVELS[level]].filter(Boolean).map((t) => `, ${t}`)}
      />
      {varied && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <p className="text-sm text-muc-nhat">Câu đổi số, mỗi em gặp một bộ số khác.</p>
          <Button variant="secondary" onClick={() => setSeed(seed + 1)}>
            Xem bộ số khác
          </Button>
        </div>
      )}
      <div className="rounded-md bg-nen px-4 py-3">
        <h3 className="font-semibold">Lời giải</h3>
        <p className="whitespace-pre-line wrap-anywhere">
          {explanation ? <FormulaText>{explanation}</FormulaText> : "Câu này chưa có lời giải."}
        </p>
        {hints.length > 0 && (
          <>
            <h3 className="mt-3 font-semibold">Gợi ý</h3>
            <ol className="list-decimal pl-5">
              {hints.map((hint) => (
                <li key={hint} className="wrap-anywhere">
                  <FormulaText>{hint}</FormulaText>
                </li>
              ))}
            </ol>
          </>
        )}
      </div>
    </div>
  );
}

function FixDialog({
  row,
  check: { subject, grade },
  onClose,
  onSaved,
}: {
  row: Row;
  check: QuestionCheck;
  onClose: () => void;
  onSaved: (saved: CheckedQuestion, images: QuestionCheck["images"]) => void;
}) {
  const [draft, setDraft] = useState<DraftQuestion>(row.question);
  const [images, setImages] = useState<QuestionCheck["images"]>({});
  const [errors, setErrors] = useState<Errors>({});
  const { busy, failure, run } = useTask();
  const [ask, dialog] = useConfirm();
  async function close() {
    const leave =
      draft === row.question ||
      (await ask({
        title: "Bỏ phần đang sửa?",
        text: "Câu hỏi giữ nguyên như trước khi bạn mở ra sửa.",
        action: "Bỏ phần sửa",
      }));
    if (leave) onClose();
  }
  async function save(event: SubmitEvent) {
    event.preventDefault();
    const parsed = questionSchema.safeParse(draft);
    if (!parsed.success) {
      return setErrors(
        fieldErrors(
          parsed.error.issues.map((i) => ({
            path: ["cau", ...i.path].join("."),
            message: i.message,
          })),
        ),
      );
    }
    setErrors({});
    const { quizId, stamp } = row;
    await run(async () =>
      onSaved(await checkDesk.fix({ quizId, stamp, question: parsed.data }), images),
    );
  }
  return (
    <Dialog title={`Sửa câu ${row.number}`} wide onClose={() => void close()}>
      {dialog}
      <form noValidate onSubmit={(e) => void save(e)}>
        <QuestionFields
          question={draft}
          subject={subject}
          grade={grade}
          errors={errors}
          onChange={setDraft}
          onImage={({ id: fileId, url }) => {
            setImages((all) => ({ ...all, [fileId]: url }));
            setDraft((now) => ({ ...now, image: { fileId, alt: now.image?.alt ?? "" } }));
          }}
        />
        {Object.keys(errors).length > 0 && (
          <p role="alert" className="mb-3 text-but-do">
            Có ô cần sửa.
          </p>
        )}
        <TaskFailure failure={failure} />
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <Button type="submit" disabled={busy}>
            {busy ? "Đang lưu" : "Lưu và cho đạt"}
          </Button>
          <p className="text-sm text-muc-nhat">Chỉ câu này đổi, các câu khác giữ nguyên.</p>
        </div>
      </form>
    </Dialog>
  );
}
