export type LessonStatus = "done" | "current" | "todo" | "locked";

export interface PathLesson {
  title: string;
  status: LessonStatus;
  href: string;
}

const STATUS_TEXT: Record<LessonStatus, string> = {
  done: "đã xong",
  current: "đang học",
  todo: "chưa xong",
  locked: "chưa mở",
};

interface Props {
  groups: PathLesson[][];
  label: string;
  /** Nhận cú bấm thường để chuyển trang không tải lại; mở tab mới vẫn dùng href. */
  onOpen?: (href: string) => void;
}

/** Lộ trình kiểu ô lò cò. Mỗi nhóm là một ô đơn (một bài) hoặc ô đôi (cặp bài đi cùng nhau). */
export function LessonPath({ groups, label, onOpen }: Props) {
  const starts = groups.map((_, i) => groups.slice(0, i).reduce((n, g) => n + g.length, 1));
  return (
    <ol className="tq-lo-co o-ly" aria-label={label}>
      {groups.map((group, i) => (
        <li key={starts[i]}>
          {group.map((lesson, j) => {
            const number = (starts[i] ?? 1) + j;
            const props = {
              className: "tq-o",
              "data-trang-thai": lesson.status,
              "aria-label": `Bài ${number}, ${lesson.title}, ${STATUS_TEXT[lesson.status]}`,
            };
            return lesson.status === "locked" ? (
              <span key={number} role="img" {...props}>
                {number}
              </span>
            ) : (
              <a
                key={number}
                href={lesson.href}
                onClick={(e) => {
                  if (!onOpen || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
                  e.preventDefault();
                  onOpen(lesson.href);
                }}
                aria-current={lesson.status === "current" ? "step" : undefined}
                {...props}
              >
                {number}
                {lesson.status === "current" && <span className="tq-soi" />}
              </a>
            );
          })}
        </li>
      ))}
    </ol>
  );
}
