import {
  type Bank,
  type BankItem,
  MAX_SUGGEST,
  type QuestionLevel,
  type Subject,
} from "@thayquyt/contracts";
import { Button, TextField } from "@thayquyt/ui";
import { useCallback, useId, useState } from "react";
import { ListFrame } from "../../../list-frame.tsx";
import { LoadView } from "../../../load-view.tsx";
import { bankDesk } from "../../../lib/bank.ts";
import { useLoad } from "../../../lib/use-load.ts";
import { TaskFailure, useTask } from "../../../task.tsx";
import { QuestionFull } from "../classes/question-full.tsx";
import { LevelField } from "../classes/questions.tsx";

type Tag = { topic: string; level: QuestionLevel | null };

/** Các câu còn thiếu chủ đề hoặc mức độ. Lưu xong thì các câu tiếp theo tự hiện ra. */
export function TagPanel({ subject, onSaved }: { subject: Subject; onSaved: () => void }) {
  const [round, setRound] = useState(0);
  const load = useCallback(
    // `round` đổi thì tải lại: những câu vừa lưu không còn trong danh sách.
    () =>
      bankDesk
        .list(String(new URLSearchParams({ subject, untagged: "1" })))
        .then((bank) => ({ bank, round })),
    [subject, round],
  );
  const { state, retry } = useLoad(load);
  return (
    <LoadView state={state} retry={retry} what="các câu chưa có chủ đề">
      {(data) => (
        <Sheet
          key={data.round}
          bank={data.bank}
          subject={subject}
          onSaved={() => {
            setRound((n) => n + 1);
            onSaved();
          }}
        />
      )}
    </LoadView>
  );
}

const savedTag = ({ question }: BankItem): Tag => ({
  topic: question.topic ?? "",
  level: question.level ?? null,
});

function Sheet({
  bank: {
    data: { items, images, topics },
    meta: { total },
  },
  subject,
  onSaved,
}: {
  bank: Bank;
  subject: Subject;
  onSaved: () => void;
}) {
  const [tags, setTags] = useState<Record<string, Tag>>({});
  const [byAi, setByAi] = useState<number | null>(null);
  const asking = useTask();
  const saving = useTask();
  const names = useId();
  const tagOf = (item: BankItem) => tags[item.question.id] ?? savedTag(item);
  const ready = items.filter((i) => tags[i.question.id]?.topic.trim());

  if (total === 0) {
    return (
      <ListFrame>
        <p>Câu nào của bạn cũng đã có chủ đề và mức độ.</p>
      </ListFrame>
    );
  }
  const suggest = () =>
    asking.run(async () => {
      const asked = items.slice(0, MAX_SUGGEST).map((i) => i.question.id);
      const found = await bankDesk.suggest(subject, asked);
      setTags((now) => ({
        ...now,
        // Ô thầy cô đã gõ thì giữ, AI chỉ điền ô còn trống.
        ...Object.fromEntries(
          found.map(({ id, topic, level }) => {
            const item = items.find((i) => i.question.id === id);
            const before = now[id] ?? (item ? savedTag(item) : { topic: "", level: null });
            return [id, { topic: before.topic.trim() || topic, level: before.level ?? level }];
          }),
        ),
      }));
      setByAi(found.length);
    });
  const save = () =>
    saving.run(async () => {
      await bankDesk.tag(
        ready.map((i) => ({ id: i.question.id, ...(tags[i.question.id] ?? savedTag(i)) })),
      );
      onSaved();
    });
  return (
    <ListFrame
      title={
        total > items.length ? `${items.length} câu đầu, còn ${total} câu` : `Còn ${total} câu`
      }
      tools={
        <>
          <Button variant="secondary" disabled={asking.busy} onClick={() => void suggest()}>
            {asking.busy ? "AI đang đọc câu hỏi" : "Nhờ AI gợi ý"}
          </Button>
          <Button disabled={saving.busy || ready.length === 0} onClick={() => void save()}>
            {ready.length > 0 ? `Lưu ${ready.length} câu` : "Lưu"}
          </Button>
        </>
      }
    >
      <TaskFailure failure={asking.failure ?? saving.failure} />
      {byAi !== null && (
        <p role="status">AI đã điền {byAi} câu. Đọc lại, sửa chỗ chưa đúng rồi bấm Lưu.</p>
      )}
      <datalist id={names}>
        {topics.map((t) => (
          <option key={t.topic} value={t.topic} />
        ))}
      </datalist>
      <ul className="tq-ds">
        {items.map((item, i) => {
          const { id } = item.question;
          const tag = tagOf(item);
          const edit = (change: Partial<Tag>) =>
            setTags((now) => ({ ...now, [id]: { ...(now[id] ?? savedTag(item)), ...change } }));
          return (
            <li
              key={id}
              className="grid gap-x-8 gap-y-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,26rem)]"
            >
              <div className="grid min-w-0 content-start gap-1.5">
                <QuestionFull
                  question={item.question}
                  image={images[item.question.image?.fileId ?? ""]}
                  more={`, trong bộ ${item.quiz.title}`}
                />
              </div>
              <div className="grid content-start gap-3 sm:grid-cols-[minmax(0,1fr)_10rem]">
                <TextField
                  name={`chu-de-${i}`}
                  label="Chủ đề"
                  maxLength={60}
                  autoComplete="off"
                  list={names}
                  value={tag.topic}
                  onChange={(e) => edit({ topic: e.target.value })}
                />
                <LevelField
                  name={`muc-do-${i}`}
                  value={tag.level}
                  onChange={(level) => edit({ level })}
                />
              </div>
            </li>
          );
        })}
      </ul>
    </ListFrame>
  );
}
