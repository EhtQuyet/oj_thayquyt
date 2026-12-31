import { type BankItem, DEFAULT_SUBJECT, MAX_QUESTIONS, type Subject } from "@thayquyt/contracts";
import { Button, Dialog, SelectField, TextField } from "@thayquyt/ui";
import { type ReactNode, useCallback, useState } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { FilterForm, useFilters } from "../../../filters.tsx";
import { ListFrame } from "../../../list-frame.tsx";
import { bankDesk, type Picked } from "../../../lib/bank.ts";
import { LEVELS, QUESTION_TYPES } from "../../../lib/class-labels.ts";
import { options as toOptions } from "../../../lib/course-labels.ts";
import { useTeachingSubject } from "../../../lib/here.ts";
import { gradeOptions, readSubject, subjectName, subjectOptions } from "../../../lib/subjects.ts";
import { useLoad } from "../../../lib/use-load.ts";
import { LoadView } from "../../../load-view.tsx";
import { DeskHead } from "../../../page-head.tsx";
import { Paged } from "../../../paged.tsx";
import { RowActions, RowButton, RowLink } from "../../../row-actions.tsx";
import { GradeField } from "../../../subject-fields.tsx";
import { TaskFailure, useTask } from "../../../task.tsx";
import { useSection } from "../classes/parts.tsx";
import { QuestionFull } from "../classes/question-full.tsx";
import { DrawForm } from "./draw.tsx";
import { TagPanel } from "./tags.tsx";

/** Mọi câu trong các bộ trắc nghiệm, tìm theo chủ đề và mức độ rồi gom thành đề mới. */
export function BankPage() {
  const teaching = useTeachingSubject();
  const asked = readSubject(useSearchParams()[0].get("subject"));
  const subject = teaching ?? asked ?? DEFAULT_SUBJECT;
  return <Desk key={subject} subject={subject} choose={teaching === null} />;
}

const SECTIONS = { tim: "Tìm câu", chon: "Đề đang gom", gan: "Gắn chủ đề" };
const NONE: Picked = { items: [], images: {} };

function Desk({ subject, choose }: { subject: Subject; choose: boolean }) {
  const navigate = useNavigate();
  const [picked, setPicked] = useState(NONE);
  const [note, setNote] = useState<string | null>(null);
  const [dialog, setDialog] = useState<"draw" | "create" | null>(null);
  // Đếm lại khi vừa lưu chủ đề.
  const [round, setRound] = useState(0);
  const loadFacts = useCallback(
    () => bankDesk.list(`subject=${subject}`).then(({ data }) => ({ ...data, round })),
    [subject, round],
  );
  const { state: facts } = useLoad(loadFacts);
  const untagged = facts.status === "ready" ? facts.data.untagged : undefined;
  const topics = facts.status === "ready" ? facts.data.topics : [];
  const keep: Record<string, string> = choose ? { subject } : {};
  const { here, tabs } = useSection(SECTIONS, "tim", {
    counts: { chon: picked.items.length, gan: untagged },
    keep,
  });
  const toPicked = () => navigate(`?${new URLSearchParams({ ...keep, muc: "chon" })}`);

  const add = ({ items, images }: Picked) =>
    setPicked((now) => {
      const has = new Set(now.items.map((i) => i.question.id));
      return {
        items: [...now.items, ...items.filter((i) => !has.has(i.question.id))].slice(
          0,
          MAX_QUESTIONS,
        ),
        images: { ...now.images, ...images },
      };
    });
  const drop = (id: string) =>
    setPicked((now) => ({ ...now, items: now.items.filter((i) => i.question.id !== id) }));
  const swap = (id: string, { items, images }: Picked) =>
    setPicked((now) => ({
      items: now.items.map((i) => (i.question.id === id ? (items[0] ?? i) : i)),
      images: { ...now.images, ...images },
    }));
  const ids = picked.items.map((i) => i.question.id);
  const create = (
    <Button disabled={ids.length === 0} onClick={() => setDialog("create")}>
      {ids.length > 0 ? `Tạo đề từ ${ids.length} câu` : "Tạo đề"}
    </Button>
  );

  return (
    <>
      <title>Ngân hàng câu hỏi - ThayQuyt</title>
      <DeskHead
        icon="notebook"
        title="Ngân hàng câu hỏi"
        lead={`Mọi câu ${subjectName(subject)} trong các bộ trắc nghiệm. Chọn từng câu hoặc để máy bốc, rồi gom thành đề mới.`}
        actions={
          <>
            <Button variant="secondary" aria-haspopup="dialog" onClick={() => setDialog("draw")}>
              Bốc đề tự động
            </Button>
            {create}
          </>
        }
        tabs={tabs}
      />
      {dialog === "draw" && (
        <Dialog title="Bốc đề tự động" wide onClose={() => setDialog(null)}>
          <DrawForm
            subject={subject}
            grade={null}
            taken={ids}
            onDrawn={(drawn, short) => {
              add(drawn);
              setNote(
                `Đã bốc ${drawn.items.length} câu.${short ? ` Ngân hàng còn thiếu: ${short}.` : ""}`,
              );
              setDialog(null);
              void toPicked();
            }}
          />
        </Dialog>
      )}
      {dialog === "create" && (
        <Dialog title="Tạo đề" onClose={() => setDialog(null)}>
          <Create subject={subject} items={picked.items} />
        </Dialog>
      )}
      {here === "gan" ? (
        <TagPanel subject={subject} onSaved={() => setRound((n) => n + 1)} />
      ) : here === "chon" ? (
        <PickedList
          subject={subject}
          picked={picked}
          note={note}
          onDrop={drop}
          onSwap={swap}
          onClear={() => {
            setPicked(NONE);
            setNote(null);
          }}
        />
      ) : (
        <Finder
          subject={subject}
          choose={choose}
          topics={topics.map((t) => t.topic)}
          picked={ids}
          onPick={add}
          onDrop={drop}
        />
      )}
    </>
  );
}

const FILTERS = ["subject", "q", "grade", "topic", "level", "type", "page"] as const;

function Finder({
  subject,
  choose,
  topics,
  picked,
  onPick,
  onDrop,
}: {
  subject: Subject;
  /** Thanh bên đang để mọi môn thì chọn môn ngay tại đây. */
  choose: boolean;
  topics: string[];
  picked: string[];
  onPick: (picked: Picked) => void;
  onDrop: (id: string) => void;
}) {
  const filters = useFilters(FILTERS);
  const query = new URLSearchParams(filters.query);
  query.set("subject", subject);
  const asked = String(query);
  const load = useCallback(() => bankDesk.list(asked), [asked]);
  const { state, retry } = useLoad(load);
  const select = (name: string, label: string, options: { value: string; label: string }[]) => (
    <SelectField name={name} label={label} hideLabel defaultValue={filters.params.get(name) ?? ""}>
      <option value="">{label}</option>
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </SelectField>
  );
  // Danh sách chủ đề tới sau thì ô chọn dựng lại để hiện đúng chủ đề đang lọc.
  const topicField = (
    <div key={topics.length} className="contents">
      {select(
        "topic",
        "Mọi chủ đề",
        topics.map((t) => ({ value: t, label: t })),
      )}
    </div>
  );
  return (
    <ListFrame
      tools={
        <FilterForm
          filters={filters}
          search="Tìm trong câu hỏi"
          keep={choose ? { subject } : undefined}
        >
          {choose && (
            <SelectField name="subject" label="Môn" hideLabel defaultValue={subject}>
              {subjectOptions().map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </SelectField>
          )}
          {select("grade", "Mọi lớp", gradeOptions())}
          {topicField}
          {select("level", "Mọi mức độ", toOptions(LEVELS))}
          {select("type", "Mọi kiểu câu", toOptions(QUESTION_TYPES))}
        </FilterForm>
      }
    >
      <LoadView state={state} retry={retry} what="câu hỏi">
        {({ data: { items, images }, meta }) =>
          meta.total === 0 ? (
            <p>
              {filters.query === "" || filters.query === `subject=${subject}`
                ? `Chưa có câu ${subjectName(subject)} nào. Soạn một bộ trắc nghiệm thì câu của bộ đó tự vào đây.`
                : "Không có câu nào khớp."}
            </p>
          ) : (
            <>
              <p className="text-muc-nhat">{meta.total.toLocaleString("vi-VN")} câu khớp</p>
              <Paged meta={meta} unit="câu hỏi">
                <ul className="tq-ds">
                  {items.map((item) => {
                    const { id } = item.question;
                    const chosen = picked.includes(id);
                    return (
                      <li key={id}>
                        <Item item={item} image={images[item.question.image?.fileId ?? ""]}>
                          <Button
                            variant="secondary"
                            icon={chosen ? "check" : "plus"}
                            aria-pressed={chosen}
                            disabled={!chosen && picked.length >= MAX_QUESTIONS}
                            onClick={() =>
                              chosen ? onDrop(id) : onPick({ items: [item], images })
                            }
                          >
                            {chosen ? "Đã chọn" : "Chọn"}
                          </Button>
                          {item.editable && (
                            <RowLink
                              to={`/soan/trac-nghiem/${item.quiz.id}`}
                              icon="edit"
                              about={`bộ ${item.quiz.title}`}
                            >
                              Sửa
                            </RowLink>
                          )}
                        </Item>
                      </li>
                    );
                  })}
                </ul>
              </Paged>
            </>
          )
        }
      </LoadView>
    </ListFrame>
  );
}

function Item({
  item: { question, quiz, grade, author, editable },
  number,
  image,
  children,
}: {
  item: BankItem;
  number?: number;
  image?: string;
  children: ReactNode;
}) {
  const tag = [question.topic || "chưa có chủ đề", question.level && LEVELS[question.level]]
    .filter(Boolean)
    .join(", ");
  return (
    <div className="flex flex-wrap items-start gap-x-8 gap-y-3">
      <div className="grid min-w-0 flex-1 basis-80 gap-1.5">
        <QuestionFull
          question={question}
          lead={number === undefined ? undefined : `Câu ${number}.`}
          image={image}
          more={`, ${tag}. ${grade === null ? "" : `Lớp ${grade}. `}Từ bộ “${quiz.title}”${editable ? "" : ` của ${author}`}.`}
        />
      </div>
      <RowActions>{children}</RowActions>
    </div>
  );
}

function PickedList({
  subject,
  picked: { items, images },
  note,
  onDrop,
  onSwap,
  onClear,
}: {
  subject: Subject;
  picked: Picked;
  note: string | null;
  onDrop: (id: string) => void;
  onSwap: (id: string, next: Picked) => void;
  onClear: () => void;
}) {
  const { busy, failure, run } = useTask();
  const [stuck, setStuck] = useState<number | null>(null);
  const points = items.reduce((sum, i) => sum + i.question.points, 0);
  /** Lấy một câu khác cùng chủ đề, mức độ, kiểu câu và lớp. */
  const another = ({ question: q, grade }: BankItem, number: number) =>
    run(async () => {
      const drawn = await bankDesk.draw({
        subject,
        grade,
        mine: false,
        unseen: false,
        rows: [{ topic: q.topic || null, level: q.level ?? null, type: q.type, count: 1 }],
        taken: items.map((i) => i.question.id),
      });
      setStuck(drawn.items.length === 0 ? number : null);
      if (drawn.items.length > 0) onSwap(q.id, drawn);
    });
  if (items.length === 0) {
    return (
      <ListFrame>
        <p>Chưa chọn câu nào. Bấm “Bốc đề tự động”, hoặc sang phần Tìm câu để chọn từng câu.</p>
      </ListFrame>
    );
  }
  return (
    <ListFrame
      title={`${items.length} câu, ${points} điểm`}
      tools={
        <Button variant="secondary" icon="close" onClick={onClear}>
          Bỏ hết
        </Button>
      }
    >
      {note && <p role="status">{note}</p>}
      <TaskFailure failure={failure} />
      {stuck !== null && (
        <p role="alert" className="text-but-do">
          Không còn câu nào cùng lớp, chủ đề, mức độ và kiểu với câu {stuck}.
        </p>
      )}
      <ol className="tq-ds">
        {items.map((item, i) => (
          <li key={item.question.id}>
            <Item item={item} number={i + 1} image={images[item.question.image?.fileId ?? ""]}>
              <RowButton
                icon="copy"
                about={`câu ${i + 1}`}
                disabled={busy}
                onClick={() => void another(item, i + 1)}
              >
                Đổi câu khác
              </RowButton>
              <RowButton
                icon="trash"
                danger
                about={`câu ${i + 1}`}
                onClick={() => onDrop(item.question.id)}
              >
                Bỏ
              </RowButton>
            </Item>
          </li>
        ))}
      </ol>
    </ListFrame>
  );
}

function Create({ subject, items }: { subject: Subject; items: BankItem[] }) {
  const navigate = useNavigate();
  const { busy, failure, run } = useTask();
  const [title, setTitle] = useState("");
  // Mọi câu cùng một lớp thì đề cũng là của lớp đó.
  const [grade, setGrade] = useState(() => {
    const [first, ...rest] = new Set(items.map((i) => i.grade));
    return rest.length === 0 && first ? String(first) : null;
  });
  return (
    <form
      noValidate
      className="grid gap-5"
      onSubmit={(e) => {
        e.preventDefault();
        void run(async () => {
          const questionIds = items.map((i) => i.question.id);
          const { id } = await bankDesk.create({ title, subject, grade, questionIds });
          await navigate(`/soan/trac-nghiem/${id}`);
        });
      }}
    >
      <TextField
        name="title"
        label="Tên đề"
        placeholder="Kiểm tra 15 phút, chương 1"
        maxLength={120}
        value={title}
        onChange={(e) => setTitle(e.target.value)}
      />
      <GradeField value={grade} onChange={setGrade} />
      <p className="text-muc-nhat">
        Đề là một bộ trắc nghiệm mới với {items.length} câu. Tạo xong thì sửa tiếp, giao cho lớp
        hoặc in ra Word.
      </p>
      <TaskFailure failure={failure} />
      <Button type="submit" className="justify-self-start" disabled={busy || !title.trim()}>
        {busy ? "Đang tạo" : "Tạo đề"}
      </Button>
    </form>
  );
}
