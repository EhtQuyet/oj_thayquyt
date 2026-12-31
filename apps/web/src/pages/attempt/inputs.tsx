import {
  BLANK,
  essayOf,
  FILE_RULES,
  type FileRef,
  matchOf,
  MAX_ANSWER_LENGTH,
  MAX_ESSAY_FILES,
  MAX_ESSAY_LENGTH,
  type PublicQuestion,
} from "@thayquyt/contracts";
import { ActionIcon, Icon, IconButton, TextAreaField } from "@thayquyt/ui";
import { Fragment, type ReactNode, useState } from "react";
import { FormulaText } from "../../formula-text.tsx";
import { fileSize, uploadFile } from "../../lib/files.ts";
import { TaskFailure, useTask } from "../../task.tsx";

export interface InputProps {
  question: PublicQuestion;
  value: string[];
  disabled: boolean;
  onChange: (value: string[]) => void;
}

/** Câu có chỗ trống nằm giữa chữ. `blank` vẽ từng chỗ trống theo thứ tự. */
export function WithBlanks({
  prompt,
  blank,
}: {
  prompt: string;
  blank: (index: number) => ReactNode;
}) {
  return (
    <p className="tq-doc mt-4 leading-[3.25rem] font-medium whitespace-pre-line wrap-anywhere">
      {prompt.split(BLANK).map((part, i) => (
        <Fragment key={i}>
          {i > 0 && blank(i - 1)}
          <FormulaText>{part}</FormulaText>
        </Fragment>
      ))}
    </p>
  );
}

export function FillInput({ question: { prompt }, value, disabled, onChange }: InputProps) {
  const count = prompt.split(BLANK).length - 1;
  // Đang soạn, chưa gõ ô trống nào thì phần đề phía trên đã hiện đủ chữ.
  if (count === 0) return null;
  return (
    <WithBlanks
      prompt={prompt}
      blank={(i) => (
        <input
          type="text"
          aria-label={`Ô trống ${i + 1}`}
          className="tq-o-nhap tq-o-trong"
          autoComplete="off"
          spellCheck={false}
          maxLength={MAX_ANSWER_LENGTH}
          disabled={disabled}
          value={value[i] ?? ""}
          // Ô rộng theo chữ đang gõ.
          size={Math.min(24, Math.max(4, (value[i] ?? "").length + 1))}
          onChange={(e) =>
            onChange(
              Array.from({ length: count }, (_, j) =>
                j === i ? e.target.value : (value[j] ?? ""),
              ),
            )
          }
        />
      )}
    />
  );
}

/** Phép tính đặt dọc. Ô kết quả là chữ của học sinh hoặc đáp án. */
export function ColumnSum({
  column: { a, op, b },
  children,
}: {
  column: NonNullable<PublicQuestion["column"]>;
  children: ReactNode;
}) {
  return (
    <div className="tq-dat-tinh mt-4">
      <span aria-hidden="true">{a}</span>
      <span aria-hidden="true">
        <b>{op === "-" ? "−" : op}</b>
        {b}
      </span>
      <span className="sr-only">
        {a} {{ "+": "cộng", "-": "trừ", "×": "nhân" }[op]} {b}
      </span>
      {children}
    </div>
  );
}

export function ColumnInput({ question: { column }, value, disabled, onChange }: InputProps) {
  if (!column) return null;
  return (
    <ColumnSum column={column}>
      <input
        type="text"
        inputMode="numeric"
        aria-label="Kết quả"
        className="tq-o-nhap"
        autoComplete="off"
        maxLength={14}
        disabled={disabled}
        value={value[0] ?? ""}
        onChange={(e) => onChange([e.target.value.replace(/\D/g, "")])}
      />
    </ColumnSum>
  );
}

export function MatchInput({
  question: { id, options, rights = [] },
  value,
  disabled,
  onChange,
}: InputProps) {
  const firstOpen = (answer: string[]) =>
    options.find((o) => matchOf(answer, o.id) === null)?.id ?? null;
  const [picked, setPicked] = useState<string | null>(null);
  const active = picked ?? firstOpen(value);
  function join(left: string, right: string) {
    const next = [
      ...value.filter((v) => !v.startsWith(`${left}=`) && !v.endsWith(`=${right}`)),
      `${left}=${right}`,
    ];
    onChange(next);
    setPicked(null);
  }
  const usedBy = (right: string) => options.findIndex((o) => matchOf(value, o.id) === right);
  return (
    <div className="mt-4 grid gap-3">
      <p className="text-sm text-muc-nhat">
        Chọn một ý bên trái, rồi bấm ý bên phải đi với nó. Kéo thả cũng được.
      </p>
      <div className="grid grid-cols-2 items-start gap-x-4 gap-y-2.5 sm:gap-x-12">
        <ul className="grid gap-2.5" aria-label="Các ý bên trái">
          {options.map((o, i) => {
            const right = matchOf(value, o.id);
            return (
              <li key={o.id}>
                <button
                  type="button"
                  className="tq-dap-an tq-noi w-full text-left"
                  data-cap={right ? i % 6 : undefined}
                  aria-pressed={active === o.id}
                  disabled={disabled}
                  onClick={() => setPicked(o.id)}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    const dropped = e.dataTransfer.getData("text/plain");
                    if (rights.some((r) => r.id === dropped)) join(o.id, dropped);
                  }}
                >
                  <span className="min-w-0 flex-1 wrap-anywhere">
                    <FormulaText>{o.text}</FormulaText>
                  </span>
                  <span aria-hidden="true" className="tq-noi-so">
                    {i + 1}
                  </span>
                  <span className="sr-only">
                    {right
                      ? `, đang nối với ${rights.find((r) => r.id === right)?.text ?? ""}`
                      : ", chưa nối"}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
        <ul className="grid gap-2.5" aria-label="Các ý bên phải">
          {rights.map((r) => {
            const by = usedBy(r.id);
            return (
              <li key={r.id}>
                <button
                  type="button"
                  name={`${id}-phai`}
                  className="tq-dap-an tq-noi w-full text-left"
                  data-cap={by >= 0 ? by % 6 : undefined}
                  draggable={!disabled}
                  disabled={disabled || active === null}
                  onDragStart={(e) => e.dataTransfer.setData("text/plain", r.id)}
                  onClick={() => active && join(active, r.id)}
                >
                  <span aria-hidden="true" className="tq-noi-so">
                    {by >= 0 ? by + 1 : ""}
                  </span>
                  <span className="min-w-0 flex-1 wrap-anywhere">
                    <FormulaText>{r.text}</FormulaText>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
      {value.length > 0 && !disabled && (
        <button
          type="button"
          className="tq-chip justify-self-start"
          onClick={() => {
            onChange([]);
            setPicked(null);
          }}
        >
          Nối lại từ đầu
        </button>
      )}
    </div>
  );
}

export function OrderInput({ question: { options }, value, disabled, onChange }: InputProps) {
  const [dragged, setDragged] = useState<number | null>(null);
  const ids = value.length === options.length ? value : options.map((o) => o.id);
  function move(from: number, to: number) {
    if (to < 0 || to >= ids.length || from === to) return;
    const next = [...ids];
    next.splice(to, 0, ...next.splice(from, 1));
    onChange(next);
  }
  return (
    <div className="mt-4 grid gap-2.5">
      <p className="text-sm text-muc-nhat">Kéo các thẻ, hoặc bấm mũi tên, để xếp từ trên xuống.</p>
      <ol className="grid max-w-xl gap-2.5">
        {ids.map((id, i) => {
          const text = options.find((o) => o.id === id)?.text ?? "";
          return (
            <li
              key={id}
              className="tq-dap-an tq-the-xep"
              draggable={!disabled}
              data-keo={dragged === i || undefined}
              onDragStart={(e) => {
                e.dataTransfer.setData("text/plain", id);
                setDragged(i);
              }}
              onDragEnd={() => setDragged(null)}
              onDragOver={(e) => {
                if (dragged === null) return;
                e.preventDefault();
                if (dragged !== i) {
                  move(dragged, i);
                  setDragged(i);
                }
              }}
            >
              <span aria-hidden="true" className="text-muc-nhat">
                <Icon name="grip" />
              </span>
              <span className="min-w-0 flex-1 wrap-anywhere">
                <span className="sr-only">Vị trí {i + 1}: </span>
                <FormulaText>{text}</FormulaText>
              </span>
              <span className="flex">
                <IconButton
                  icon="up"
                  label={`Đưa ${text} lên`}
                  disabled={disabled || i === 0}
                  onClick={() => move(i, i - 1)}
                />
                <IconButton
                  icon="down"
                  label={`Đưa ${text} xuống`}
                  disabled={disabled || i === ids.length - 1}
                  onClick={() => move(i, i + 1)}
                />
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

const isPhoto = (name: string) => /\.(png|jpe?g|webp)$/i.test(name);
/** Ảnh chụp bài làm, bấm vào thì mở cỡ lớn. */
export function EssayPage({ file, number }: { file: FileRef; number: number }) {
  return (
    <a href={file.url} target="_blank" rel="noreferrer" className="tq-trang-bai">
      {isPhoto(file.name) ? (
        <img src={file.url} alt={`Bài làm, trang ${number}`} loading="lazy" />
      ) : (
        <span className="grid justify-items-center gap-1 p-3 text-sm wrap-anywhere">
          <ActionIcon name="file" size={28} />
          {file.name} ({fileSize(file.size)})
        </span>
      )}
    </a>
  );
}

export function EssayInput({
  question: { id },
  value,
  disabled,
  files,
  graded,
  onChange,
}: InputProps & {
  /** Ảnh đã có trong bài, theo mã. */
  files: Record<string, FileRef>;
  /** Có giáo viên chấm nên nhận ảnh. Tự luyện thì không. */
  graded: boolean;
}) {
  const [added, setAdded] = useState<Record<string, FileRef>>({});
  const { busy, failure, run } = useTask();
  const { text, files: pages } = essayOf(value);
  const room = MAX_ESSAY_FILES - pages.length;
  const pick = (list: File[]) =>
    run(async () => {
      const refs: FileRef[] = [];
      // Từng tệp một: mạng điện thoại yếu mà gửi cùng lúc thì dễ hỏng cả loạt.
      try {
        for (const file of list.slice(0, room)) refs.push(await uploadFile("essay", file));
      } finally {
        if (refs.length > 0) {
          setAdded((all) => ({ ...all, ...Object.fromEntries(refs.map((r) => [r.id, r])) }));
          onChange([text, ...pages, ...refs.map((r) => r.id)]);
        }
      }
    });
  return (
    <div className="mt-4 grid gap-4">
      <TextAreaField
        name={id}
        label="Bài làm"
        hint={
          graded
            ? "Gõ ở đây, hoặc làm ra giấy rồi chụp ảnh gửi lên. Dùng cả hai cũng được."
            : "Làm ra vở hoặc gõ ở đây. Nộp xong em xem lời giải và thang điểm để tự đối chiếu."
        }
        rows={4}
        className="tq-tu-gian"
        maxLength={MAX_ESSAY_LENGTH}
        // Đang gửi ảnh thì khoá ô gõ, để chữ gõ thêm không bị bản cũ đè lên.
        disabled={disabled || busy}
        value={text}
        onChange={(e) => onChange([e.target.value, ...pages])}
      />
      {graded && (
        <div className="grid gap-3">
          {pages.length > 0 && (
            <ul className="flex flex-wrap gap-3" aria-label="Ảnh bài làm">
              {pages.map((page, i) => {
                const file = added[page] ?? files[page];
                return (
                  <li key={page} className="relative">
                    {file ? (
                      <EssayPage file={file} number={i + 1} />
                    ) : (
                      <span className="tq-trang-bai">Trang {i + 1}</span>
                    )}
                    {!disabled && (
                      <span className="absolute top-1 right-1 rounded-md bg-giay">
                        <IconButton
                          icon="trash"
                          label={`Bỏ trang ${i + 1}`}
                          onClick={() => onChange([text, ...pages.filter((p) => p !== page)])}
                        />
                      </span>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
          {!disabled && room > 0 && (
            <label
              className="tq-nut gap-2 justify-self-start"
              data-kieu="secondary"
              aria-disabled={busy || undefined}
            >
              <input
                type="file"
                multiple
                className="sr-only"
                accept={FILE_RULES.essay.extensions.map((e) => `.${e}`).join(",")}
                disabled={busy}
                onChange={(e) => {
                  const list = [...(e.target.files ?? [])];
                  e.target.value = "";
                  if (list.length > 0) void pick(list);
                }}
              />
              <Icon name="image" />
              {busy ? "Đang gửi ảnh" : pages.length > 0 ? "Thêm ảnh" : "Chụp hoặc chọn ảnh bài làm"}
            </label>
          )}
          <p className="text-sm text-muc-nhat">
            Tối đa {MAX_ESSAY_FILES} trang, ảnh hoặc PDF. Chỉ em và thầy cô của lớp xem được.
          </p>
          <TaskFailure failure={failure} />
        </div>
      )}
    </div>
  );
}

/** Các gợi ý của người soạn, mở lần lượt từng cái. */
export function Hints({
  hints,
  first = 0,
}: {
  hints: string[];
  /** Số gợi ý mở sẵn. */
  first?: number;
}) {
  const [shown, setShown] = useState(first);
  return (
    <div className="mt-4 grid gap-2">
      {shown > 0 && (
        <ol className="grid gap-2" aria-label="Gợi ý">
          {hints.slice(0, shown).map((hint, i) => (
            <li key={i} className="tq-doc rounded-md bg-nang px-4 py-2.5 text-tren-quyt">
              <b>Gợi ý {i + 1}.</b> <FormulaText>{hint}</FormulaText>
            </li>
          ))}
        </ol>
      )}
      {shown < hints.length && (
        <button
          type="button"
          className="tq-chip justify-self-start"
          onClick={() => setShown(shown + 1)}
        >
          {shown === 0 ? "Xem gợi ý" : `Gợi ý tiếp (còn ${hints.length - shown})`}
        </button>
      )}
    </div>
  );
}
