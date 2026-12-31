import { ActionIcon } from "@thayquyt/ui";

/** Ô đầu dòng của một bài học: số thứ tự, dấu xong, hoặc tô đậm bài đang tới. */
export function LessonMark({
  order,
  done,
  here = false,
}: {
  order: number | undefined;
  done: boolean;
  here?: boolean;
}) {
  return (
    <span className="tq-o-lam shrink-0" data-lam={done ? "xong" : here ? "toi" : "so"}>
      {done ? <ActionIcon name="check" size={32} /> : order}
    </span>
  );
}
