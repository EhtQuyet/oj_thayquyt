import { type FileRef, MAX_QUESTIONS } from "@thayquyt/contracts";
import { Button, Chips, Dialog, Icon, IconButton, TextAreaField } from "@thayquyt/ui";
import { useState } from "react";
import { FormulaText } from "../../../formula-text.tsx";
import { QUESTION_TYPES } from "../../../lib/class-labels.ts";
import { uploadFile } from "../../../lib/files.ts";
import {
  type FoundQuestion,
  type FoundQuestions,
  QuestionFileError,
  questionsInFile,
  questionsInPaste,
  SAMPLE_ROWS,
} from "../../../lib/question-file.ts";
import { downloadSheet } from "../../../lib/sheet.ts";
import { wordImages } from "../../../lib/word-file.ts";
import type { DraftQuestion } from "./questions.tsx";

interface Props {
  /** Còn thêm được bao nhiêu câu. */
  room: number;
  onAdd: (questions: DraftQuestion[]) => void;
  onImage: (questionId: string, file: FileRef, alt: string) => void;
  /** `lostImages`: số hình chưa tải lên được. */
  onDone: (result: { ids: string[]; lostImages: number }) => void;
}

/** Nút mở hộp thoại nhập đề có sẵn. Đọc tệp ngay trên máy, thầy cô soát rồi mới thêm vào bài. */
export function ImportQuestions(props: Props) {
  const [open, setOpen] = useState(false);
  const [found, setFound] = useState<(FoundQuestions & { name: string }) | null>(null);
  const close = () => {
    setOpen(false);
    setFound(null);
  };
  return (
    <>
      <Button variant="secondary" className="gap-1.5" onClick={() => setOpen(true)}>
        <Icon name="file" />
        Nhập từ Word, Excel
      </Button>
      {open && (
        <Dialog
          title={found ? `Soát lại: ${found.name}` : "Nhập câu hỏi có sẵn"}
          wide
          onClose={close}
        >
          {found ? (
            <Review
              {...props}
              found={found}
              onBack={() => setFound(null)}
              onDone={(result) => {
                close();
                props.onDone(result);
              }}
            />
          ) : (
            <Pick onFound={setFound} />
          )}
        </Dialog>
      )}
    </>
  );
}

function Pick({ onFound }: { onFound: (found: FoundQuestions & { name: string }) => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [text, setText] = useState("");
  async function read(file: File) {
    setBusy(true);
    setError(null);
    try {
      onFound({ ...(await questionsInFile(file)), name: file.name });
    } catch (e) {
      setError(
        e instanceof QuestionFileError
          ? e.message
          : "Không đọc được tệp này. Thử chép đề rồi dán vào ô bên dưới.",
      );
      setBusy(false);
    }
  }
  function split() {
    const questions = questionsInPaste(text);
    if (questions.length > 0) onFound({ questions, name: "đề vừa dán" });
    else setError('Không thấy câu hỏi nào. Mỗi câu cần bắt đầu bằng "Câu 1.", "Câu 2.".');
  }
  return (
    <div className="grid gap-6 md:grid-cols-[minmax(0,1fr)_20rem] md:gap-8">
      <div className="grid content-start gap-5">
        <div className="flex flex-wrap items-center gap-3">
          <label className="tq-nut gap-2" data-kieu="primary" aria-disabled={busy || undefined}>
            <input
              type="file"
              className="sr-only"
              accept=".docx,.xlsx"
              disabled={busy}
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (file) void read(file);
              }}
            />
            <Icon name="file" />
            {busy ? "Đang đọc tệp" : "Chọn tệp .docx hoặc .xlsx"}
          </label>
          <Button
            variant="secondary"
            className="gap-2"
            onClick={() => downloadSheet("mau-cau-hoi", SAMPLE_ROWS)}
          >
            <Icon name="grade" />
            Tải tệp Excel mẫu
          </Button>
        </div>
        {error && (
          <p role="alert" className="text-but-do wrap-anywhere">
            {error}
          </p>
        )}
        <TextAreaField
          name="dan-de"
          label="Hoặc dán đề vào đây"
          rows={7}
          placeholder={"Câu 1. 2 + 3 bằng mấy?\nA. 4   B. 5   C. 6   D. 7\nĐáp án: B"}
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        <Button
          variant="secondary"
          className="justify-self-start"
          disabled={!text.trim() || busy}
          onClick={split}
        >
          Tách câu hỏi
        </Button>
      </div>
      <div>
        <h3 className="mb-2 text-base font-semibold">Phần mềm nhận đáp án đúng từ</h3>
        <ul className="grid list-disc gap-1.5 pl-5">
          <li>đáp án gạch chân, tô nền hoặc chữ đỏ</li>
          <li>dòng “Đáp án: B” dưới câu hỏi</li>
          <li>bảng đáp án ở cuối đề</li>
        </ul>
        <p className="mt-4 text-sm text-muc-nhat">
          Đọc được công thức soạn bằng Equation của Word và hình trong câu hỏi. Công thức MathType
          thì phải gõ lại. Phần mềm sẽ chỉ ra câu nào cần xem.
        </p>
      </div>
    </div>
  );
}

function Review({
  found,
  room,
  onAdd,
  onImage,
  onBack,
  onDone,
}: Props & { found: FoundQuestions; onBack: () => void }) {
  const { questions, source } = found;
  const [picked, setPicked] = useState(
    () => new Set(questions.slice(0, room).map((q) => q.question.id)),
  );
  const [view, setView] = useState("all");
  const [progress, setProgress] = useState<string | null>(null);
  const unsure = questions.filter((q) => q.notes.length > 0);
  const chosen = questions.filter((q) => picked.has(q.question.id));
  const allPicked = chosen.length === questions.length;

  async function add() {
    onAdd(chosen.map((q) => q.question));
    const withImage = chosen.filter((q) => q.image);
    let lost = 0;
    if (source && withImage.length > 0) {
      setProgress("Đang tải hình lên");
      const files = await wordImages(
        source,
        withImage.map((q) => q.image ?? ""),
      ).catch(() => new Map<string, File>());
      for (const [i, { question, image = "" }] of withImage.entries()) {
        setProgress(`Đang tải hình ${i + 1}/${withImage.length}`);
        const file = files.get(image);
        try {
          if (!file) throw new Error("Không có hình");
          onImage(question.id, await uploadFile("lesson_image", file), "Hình trong đề");
        } catch {
          lost++;
        }
      }
    }
    onDone({ ids: chosen.map((q) => q.question.id), lostImages: lost });
  }

  return (
    <div className="grid gap-4">
      <p>
        Đọc được <strong>{questions.length} câu</strong>
        {unsure.length > 0
          ? `, trong đó ${unsure.length} câu cần xem lại. Thêm vào rồi sửa tiếp cũng được.`
          : ". Câu nào cũng đủ đáp án."}
      </p>
      {questions.length > room && (
        <p className="text-but-do">
          Bài này chỉ thêm được {room} câu nữa, vì mỗi bài tối đa {MAX_QUESTIONS} câu.
        </p>
      )}
      {unsure.length > 0 && (
        <Chips
          name="loc-cau"
          legend="Hiện"
          options={[
            { value: "all", label: `Tất cả ${questions.length} câu` },
            { value: "unsure", label: `${unsure.length} câu cần xem lại` },
          ]}
          value={view}
          onChange={setView}
        />
      )}
      <ol
        className="tq-ds max-h-[34dvh] sm:max-h-[52dvh] overflow-y-auto"
        aria-label="Câu hỏi đọc được"
      >
        {questions.map((q, i) => (
          <li key={q.question.id} hidden={view === "unsure" && q.notes.length === 0}>
            <Row
              number={i + 1}
              found={q}
              picked={picked.has(q.question.id)}
              onPick={(on) =>
                setPicked((now) => {
                  const next = new Set(now);
                  if (on) next.add(q.question.id);
                  else next.delete(q.question.id);
                  return next;
                })
              }
            />
          </li>
        ))}
      </ol>
      <div className="flex flex-wrap items-center gap-3">
        <Button
          disabled={progress !== null || chosen.length === 0 || chosen.length > room}
          onClick={() => void add()}
        >
          {progress ?? `Thêm ${chosen.length} câu vào bài`}
        </Button>
        <Button
          variant="secondary"
          disabled={progress !== null}
          onClick={() => setPicked(new Set(allPicked ? [] : questions.map((q) => q.question.id)))}
        >
          {allPicked ? "Bỏ chọn hết" : "Chọn hết"}
        </Button>
        <Button variant="secondary" disabled={progress !== null} onClick={onBack}>
          Chọn tệp khác
        </Button>
      </div>
    </div>
  );
}

function Row({
  number,
  found: { question: q, notes, image },
  picked,
  onPick,
}: {
  number: number;
  found: FoundQuestion;
  picked: boolean;
  onPick: (on: boolean) => void;
}) {
  const statements = q.type === "statements";
  return (
    <div className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3">
      <input
        type="checkbox"
        className="mt-1 size-5"
        aria-label={`Lấy câu ${number}`}
        checked={picked}
        onChange={(e) => onPick(e.target.checked)}
      />
      <div className={`grid min-w-0 gap-1.5 ${picked ? "" : "opacity-60"}`}>
        <p className="whitespace-pre-line wrap-anywhere">
          <strong>Câu {number}.</strong> <FormulaText>{q.prompt || "Chưa có câu hỏi"}</FormulaText>
        </p>
        {q.code && (
          <pre className="font-ma overflow-x-auto rounded-md border border-ke px-3 py-2 text-sm">
            {q.code}
          </pre>
        )}
        {q.options.length > 0 && (
          <ul className="grid gap-x-6 gap-y-1 sm:grid-cols-2">
            {q.options.map((o, i) => (
              <li
                key={o.id}
                className={`flex gap-2 wrap-anywhere ${o.correct ? "font-semibold text-la" : ""}`}
              >
                <span className="shrink-0">
                  {statements ? `${"abcd"[i] ?? ""})` : `${"ABCDEFGH"[i] ?? ""}.`}
                </span>
                <span className="min-w-0">
                  <FormulaText>{o.text || "Chưa có đáp án"}</FormulaText>
                  {statements ? (o.correct ? " (Đúng)" : " (Sai)") : null}
                  {!statements && o.correct && <span className="sr-only"> (đáp án đúng)</span>}
                </span>
              </li>
            ))}
          </ul>
        )}
        {q.accepted.length > 0 && (
          <p className="font-semibold text-la">Đáp án: {q.accepted.join(" hoặc ")}</p>
        )}
        <p className="text-sm text-muc-nhat">
          {QUESTION_TYPES[q.type]}
          {image && ", có hình"}
          {q.explanation && ", có lời giải"}
        </p>
        {notes.map((note) => (
          <p key={note} className="text-sm text-but-do wrap-anywhere">
            {note}
          </p>
        ))}
      </div>
    </div>
  );
}

/** Đứng ngay trên câu đầu tiên vừa thêm. */
export function ImportedNote({
  ids,
  lostImages,
  onUndo,
  onClose,
}: {
  ids: string[];
  lostImages: number;
  onUndo: () => void;
  onClose: () => void;
}) {
  return (
    <div role="status" className="flex flex-wrap items-center gap-x-3 gap-y-2 py-1">
      <p className="min-w-0 flex-1 basis-64">
        <strong>Vừa thêm {ids.length} câu bên dưới.</strong> Xem lại rồi bấm Lưu bài.
        {lostImages > 0 && ` Có ${lostImages} hình chưa tải lên được, thầy cô thêm lại giúp.`}
      </p>
      <Button variant="secondary" onClick={onUndo}>
        Bỏ các câu này
      </Button>
      <IconButton icon="close" label="Ẩn thông báo" onClick={onClose} />
    </div>
  );
}
